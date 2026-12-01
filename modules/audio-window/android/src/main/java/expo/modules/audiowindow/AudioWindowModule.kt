package expo.modules.audiowindow

import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder

private const val TARGET_RATE = 16_000
private const val TIMEOUT_US = 10_000L

class AudioWindowException(message: String) : CodedException(message)

/** Decodes a time window of an audio file into a 16 kHz mono 16-bit WAV file. */
class AudioWindowModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AudioWindow")

    AsyncFunction("getDurationAsync") { inputUri: String ->
      val extractor = MediaExtractor()
      try {
        extractor.setDataSource(pathOf(inputUri))
        val track = audioTrack(extractor) ?: throw AudioWindowException("The file has no audio track.")
        val format = extractor.getTrackFormat(track)
        if (format.containsKey(MediaFormat.KEY_DURATION)) format.getLong(MediaFormat.KEY_DURATION) / 1_000_000.0 else 0.0
      } finally {
        extractor.release()
      }
    }

    AsyncFunction("decodeToWavAsync") { inputUri: String, startSec: Double, durationSec: Double, outputUri: String ->
      val samples = decodeWindow(pathOf(inputUri), startSec, durationSec)
      writeWav(samples, File(pathOf(outputUri)))
      mapOf("durationSec" to samples.size.toDouble() / TARGET_RATE)
    }
  }
}

private fun pathOf(uri: String): String = if (uri.startsWith("file://")) Uri.parse(uri).path ?: uri else uri

private fun audioTrack(extractor: MediaExtractor): Int? {
  for (index in 0 until extractor.trackCount) {
    val mime = extractor.getTrackFormat(index).getString(MediaFormat.KEY_MIME) ?: continue
    if (mime.startsWith("audio/")) return index
  }
  return null
}

/** Growable array of mono samples at the source rate. */
private class SampleBuffer(capacity: Int) {
  var data = ShortArray(maxOf(capacity, 1024))
  var size = 0
  fun add(value: Short) {
    if (size == data.size) data = data.copyOf(data.size * 2)
    data[size++] = value
  }
}

/**
 * Decodes [startSec, startSec + durationSec) to mono 16 kHz samples. The
 * extractor seeks to the sync frame before the start, so samples are trimmed
 * by their presentation time.
 */
private fun decodeWindow(path: String, startSec: Double, durationSec: Double): ShortArray {
  val extractor = MediaExtractor()
  var codec: MediaCodec? = null
  try {
    extractor.setDataSource(path)
    val track = audioTrack(extractor) ?: throw AudioWindowException("The file has no audio track.")
    extractor.selectTrack(track)
    val format = extractor.getTrackFormat(track)
    val mime = format.getString(MediaFormat.KEY_MIME)!!

    var sampleRate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE)
    var channels = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
    var floatPcm = false

    val startUs = (startSec * 1_000_000).toLong()
    val endUs = ((startSec + durationSec) * 1_000_000).toLong()
    extractor.seekTo(startUs, MediaExtractor.SEEK_TO_PREVIOUS_SYNC)

    codec = MediaCodec.createDecoderByType(mime)
    codec.configure(format, null, null, 0)
    codec.start()

    val mono = SampleBuffer((durationSec * sampleRate).toInt() + sampleRate)
    val info = MediaCodec.BufferInfo()
    var inputDone = false
    var outputDone = false

    while (!outputDone) {
      if (!inputDone) {
        val inIndex = codec.dequeueInputBuffer(TIMEOUT_US)
        if (inIndex >= 0) {
          val buffer = codec.getInputBuffer(inIndex)!!
          val size = extractor.readSampleData(buffer, 0)
          if (size < 0 || extractor.sampleTime > endUs) {
            codec.queueInputBuffer(inIndex, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
            inputDone = true
          } else {
            codec.queueInputBuffer(inIndex, 0, size, extractor.sampleTime, 0)
            extractor.advance()
          }
        }
      }

      val outIndex = codec.dequeueOutputBuffer(info, TIMEOUT_US)
      when {
        outIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
          val output = codec.outputFormat
          sampleRate = output.getInteger(MediaFormat.KEY_SAMPLE_RATE)
          channels = output.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
          floatPcm = output.containsKey(MediaFormat.KEY_PCM_ENCODING) &&
            output.getInteger(MediaFormat.KEY_PCM_ENCODING) == AudioFormat.ENCODING_PCM_FLOAT
        }
        outIndex >= 0 -> {
          if (info.size > 0) {
            val buffer = codec.getOutputBuffer(outIndex)!!.order(ByteOrder.LITTLE_ENDIAN)
            buffer.position(info.offset)
            buffer.limit(info.offset + info.size)
            appendMono(buffer, info.presentationTimeUs, sampleRate, channels, floatPcm, startUs, endUs, mono)
          }
          codec.releaseOutputBuffer(outIndex, false)
          if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) outputDone = true
        }
      }
    }
    return resample(mono.data, mono.size, sampleRate)
  } finally {
    codec?.stop()
    codec?.release()
    extractor.release()
  }
}

/** Averages the channels of one decoded buffer, keeping only frames inside the window. */
private fun appendMono(
  buffer: ByteBuffer,
  ptsUs: Long,
  sampleRate: Int,
  channels: Int,
  floatPcm: Boolean,
  startUs: Long,
  endUs: Long,
  out: SampleBuffer,
) {
  val bytesPerSample = if (floatPcm) 4 else 2
  val frames = buffer.remaining() / (bytesPerSample * channels)
  for (frame in 0 until frames) {
    var sum = 0f
    for (channel in 0 until channels) {
      sum += if (floatPcm) buffer.float * 32767f else buffer.short.toFloat()
    }
    val timeUs = ptsUs + frame * 1_000_000L / sampleRate
    if (timeUs < startUs || timeUs >= endUs) continue
    out.add((sum / channels).coerceIn(-32768f, 32767f).toInt().toShort())
  }
}

/** Linear resampling to 16 kHz. Speech has little energy above 8 kHz, so no filter is needed for Whisper. */
private fun resample(input: ShortArray, size: Int, sourceRate: Int): ShortArray {
  if (sourceRate == TARGET_RATE) return input.copyOf(size)
  val outSize = (size.toLong() * TARGET_RATE / sourceRate).toInt()
  val ratio = sourceRate.toDouble() / TARGET_RATE
  return ShortArray(outSize) { i ->
    val position = i * ratio
    val left = position.toInt().coerceAtMost(size - 1)
    val right = (left + 1).coerceAtMost(size - 1)
    val fraction = position - left
    (input[left] + (input[right] - input[left]) * fraction).toInt().toShort()
  }
}

private fun writeWav(samples: ShortArray, file: File) {
  file.parentFile?.mkdirs()
  val dataBytes = samples.size * 2
  val header = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN).apply {
    put("RIFF".toByteArray())
    putInt(36 + dataBytes)
    put("WAVE".toByteArray())
    put("fmt ".toByteArray())
    putInt(16)
    putShort(1)
    putShort(1)
    putInt(TARGET_RATE)
    putInt(TARGET_RATE * 2)
    putShort(2)
    putShort(16)
    put("data".toByteArray())
    putInt(dataBytes)
  }
  BufferedOutputStream(FileOutputStream(file)).use { stream ->
    stream.write(header.array())
    val body = ByteBuffer.allocate(dataBytes).order(ByteOrder.LITTLE_ENDIAN)
    body.asShortBuffer().put(samples)
    stream.write(body.array())
  }
}
