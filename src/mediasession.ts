import snapcast512 from './assets/snapcast-512.png';
import { SnapControl } from './snapcontrol';
import { SnapStream } from './snapstream';

/// Show the track of this browser's group on the lock screen and handle media keys
export function updateMediaSession(control: SnapControl, audio: HTMLAudioElement) {
  if (!('mediaSession' in navigator))
    return;
  try {
    const stream = control.getStreamFromClient(SnapStream.getClientId());
    const streamId = stream.id;
    const properties = stream.properties;
    const metadata = properties.metadata;
    const title: string = metadata?.title || "Unknown Title";
    const artist: string = (metadata?.artist !== undefined) ? metadata?.artist.join(', ') : "Unknown Artist";
    const album: string = metadata?.album || "";
    let artwork: Array<MediaImage> = [{ src: snapcast512, sizes: '512x512', type: 'image/png' }];
    if (metadata?.artUrl !== undefined) {
      artwork = [
        { src: metadata.artUrl, sizes: '96x96', type: 'image/png' },
        { src: metadata.artUrl, sizes: '128x128', type: 'image/png' },
        { src: metadata.artUrl, sizes: '192x192', type: 'image/png' },
        { src: metadata.artUrl, sizes: '256x256', type: 'image/png' },
        { src: metadata.artUrl, sizes: '384x384', type: 'image/png' },
        { src: metadata.artUrl, sizes: '512x512', type: 'image/png' },
      ]
    } // || 'snapcast-512.png';
    console.info('Metadata title: ' + title + ', artist: ' + artist + ', album: ' + album + ", artwork: " + artwork);
    navigator.mediaSession!.metadata = new MediaMetadata({
      title: title,
      artist: artist,
      album: album,
      artwork: artwork
    });

    const mediaSession = navigator.mediaSession!;
    let play_state: MediaSessionPlaybackState = "none";
    if (properties.playbackStatus !== undefined) {
      if (properties.playbackStatus === "playing") {
        console.debug('updateMediaSession: playing');
        audio.play();
        play_state = "playing";
      }
      else if (properties.playbackStatus === "paused") {
        console.debug('updateMediaSession: paused');
        audio.pause();
        play_state = "paused";
      }
      else if (properties.playbackStatus === "stopped") {
        console.debug('updateMediaSession: stopped');
        audio.pause();
        play_state = "none";
      }
    }

    mediaSession.playbackState = play_state;
    mediaSession.setActionHandler('play', properties.canPlay ? () => { control.control(streamId, 'play') } : null);
    mediaSession.setActionHandler('pause', properties.canPause ? () => { control.control(streamId, 'pause') } : null);
    mediaSession.setActionHandler('previoustrack', properties.canGoPrevious ? () => { control.control(streamId, 'previous') } : null);
    mediaSession.setActionHandler('nexttrack', properties.canGoNext ? () => { control.control(streamId, 'next') } : null);
    try {
      mediaSession.setActionHandler('stop', properties.canControl ? () => { control.control(streamId, 'stop') } : null);
    } catch {
      console.debug('Warning! The "stop" media session action is not supported.');
    }
    const defaultSkipTime: number = 10; // Time to skip in seconds by default
    mediaSession.setActionHandler('seekbackward', properties.canSeek ?
      (event: MediaSessionActionDetails) => {
        const offset: number = (event.seekOffset || defaultSkipTime) * -1;
        control.control(streamId, 'seek', { 'offset': offset })
      } : null);

    mediaSession.setActionHandler('seekforward', properties.canSeek ? (event: MediaSessionActionDetails) => {
      const offset: number = event.seekOffset || defaultSkipTime;
      control.control(streamId, 'seek', { 'offset': offset })
    } : null);

    try {
      mediaSession.setActionHandler('seekto', properties.canSeek ? (event: MediaSessionActionDetails) => {
        const position: number = event.seekTime || 0;
        control.control(streamId, 'setPosition', { 'position': position })
      } : null);
    } catch {
      console.debug('Warning! The "seekto" media session action is not supported.');
    }

    if ((metadata?.duration !== undefined) && (properties.position !== undefined) && (properties.position! <= metadata.duration!)) {
      if ('setPositionState' in mediaSession) {
        console.debug('Updating position state: ' + properties.position! + '/' + metadata.duration!);
        mediaSession.setPositionState!({
          duration: metadata.duration,
          playbackRate: 1.0,
          position: properties.position!
        });
      }
    }
    else {
      mediaSession.setPositionState!({
        duration: 0,
        playbackRate: 1.0,
        position: 0
      });
    }
  } catch (e) {
    console.debug('updateMediaSession failed: ' + e);
  }
}
