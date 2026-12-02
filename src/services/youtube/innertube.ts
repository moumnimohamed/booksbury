import { Innertube, Log, Platform, type Types } from 'youtubei.js/react-native';

/**
 * Shared youtubei.js client. It talks to Innertube, the internal API used by
 * YouTube's own apps, so no API key is needed.
 *
 * Stream URLs carry a parameter that has to be transformed by code taken from
 * YouTube's player script. The library extracts that code and hands it over as
 * a script ending in `return ...`. Hermes supports the Function constructor, so
 * the script runs as is.
 */
Platform.shim.eval = (data) => new Function(data.output)() as Types.EvalResult;
Log.setLevel(Log.Level.ERROR);

/**
 * Client whose stream URLs can be downloaded in full without a proof of origin
 * token. Verified in November 2026. Other clients (WEB, IOS, ANDROID_VR) are
 * cut off after the first megabyte or return no URL at all. YouTube changes
 * this regularly, so it is the first thing to check when downloads break.
 */
export const STREAM_CLIENT = 'VISIONOS' as const;

/** Client used only for fields the stream client leaves out, like the publish date. */
export const METADATA_CLIENT = 'WEB' as const;

let client: Promise<Innertube> | null = null;

/** Created on first use. A failed creation is retried on the next call. */
export const getInnertube = (): Promise<Innertube> => {
  if (!client) {
    client = Innertube.create({ retrieve_player: true }).catch((error: unknown) => {
      client = null;
      throw error;
    });
  }
  return client;
};
