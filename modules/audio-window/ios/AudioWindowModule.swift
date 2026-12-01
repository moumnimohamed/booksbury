import AVFoundation
import ExpoModulesCore

private let targetSampleRate = 16_000
private let bytesPerSecond = targetSampleRate * 2

final class AudioWindowException: GenericException<String> {
  override var reason: String { param }
}

/// Decodes a time window of an audio file into a 16 kHz mono 16-bit WAV file.
public class AudioWindowModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AudioWindow")

    AsyncFunction("getDurationAsync") { (inputUri: URL) -> Double in
      let asset = AVURLAsset(url: inputUri)
      let duration = try await asset.load(.duration)
      return duration.seconds.isFinite ? duration.seconds : 0
    }

    AsyncFunction("decodeToWavAsync") { (inputUri: URL, startSec: Double, durationSec: Double, outputUri: URL) -> [String: Double] in
      let asset = AVURLAsset(url: inputUri)
      guard let track = try await asset.loadTracks(withMediaType: .audio).first else {
        throw AudioWindowException("The file has no audio track.")
      }

      let reader = try AVAssetReader(asset: asset)
      reader.timeRange = CMTimeRange(
        start: CMTime(seconds: max(0, startSec), preferredTimescale: 1000),
        duration: CMTime(seconds: max(0, durationSec), preferredTimescale: 1000)
      )
      // The mix output converts to the requested rate and channel count.
      let output = AVAssetReaderAudioMixOutput(audioTracks: [track], audioSettings: [
        AVFormatIDKey: kAudioFormatLinearPCM,
        AVSampleRateKey: targetSampleRate,
        AVNumberOfChannelsKey: 1,
        AVLinearPCMBitDepthKey: 16,
        AVLinearPCMIsFloatKey: false,
        AVLinearPCMIsBigEndianKey: false,
        AVLinearPCMIsNonInterleaved: false,
      ])
      guard reader.canAdd(output) else {
        throw AudioWindowException("This audio format cannot be decoded.")
      }
      reader.add(output)
      guard reader.startReading() else {
        throw AudioWindowException(reader.error?.localizedDescription ?? "The audio could not be read.")
      }

      var pcm = Data()
      pcm.reserveCapacity(Int(durationSec) * bytesPerSecond)
      while let sample = output.copyNextSampleBuffer() {
        if let block = CMSampleBufferGetDataBuffer(sample) {
          let length = CMBlockBufferGetDataLength(block)
          var chunk = Data(count: length)
          chunk.withUnsafeMutableBytes { pointer in
            if let base = pointer.baseAddress {
              CMBlockBufferCopyDataBytes(block, atOffset: 0, dataLength: length, destination: base)
            }
          }
          pcm.append(chunk)
        }
        CMSampleBufferInvalidate(sample)
      }
      if reader.status == .failed {
        throw AudioWindowException(reader.error?.localizedDescription ?? "The audio could not be decoded.")
      }

      try writeWav(pcm: pcm, to: outputUri)
      return ["durationSec": Double(pcm.count) / Double(bytesPerSecond)]
    }
  }
}

private func writeWav(pcm: Data, to url: URL) throws {
  var header = Data()
  func append<T: FixedWidthInteger>(_ value: T) {
    var little = value.littleEndian
    header.append(Data(bytes: &little, count: MemoryLayout<T>.size))
  }
  header.append("RIFF".data(using: .ascii)!)
  append(UInt32(36 + pcm.count))
  header.append("WAVE".data(using: .ascii)!)
  header.append("fmt ".data(using: .ascii)!)
  append(UInt32(16))
  append(UInt16(1))
  append(UInt16(1))
  append(UInt32(targetSampleRate))
  append(UInt32(bytesPerSecond))
  append(UInt16(2))
  append(UInt16(16))
  header.append("data".data(using: .ascii)!)
  append(UInt32(pcm.count))

  try? FileManager.default.removeItem(at: url)
  try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
  try (header + pcm).write(to: url)
}
