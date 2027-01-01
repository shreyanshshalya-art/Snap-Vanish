# Snap Vanish

**Snap your fingers on camera and turn to dust.** A Chrome extension for Google Meet, Microsoft Teams and Zoom (web) that adds a Thanos-style "snap" effect to your video calls.

Snap and you crumble into dust that blows away. Everyone else sees the empty room behind you, and your microphone mutes at the same moment. Snap again and the dust flies back, you reappear, and your mic unmutes.

## How it works

On-device hand tracking recognises a real finger snap, confirmed by the click sound from your microphone, so normal hand movements and typing don't trigger it. An AI model separates you from the background, and the extension rebuilds the empty room from what your camera has already seen. For the cleanest result, use **Capture empty room** and step out of view for a few seconds.

## Features

- Real finger-snap detection (hand tracking + mic click confirmation)
- Automatic mic mute and unmute
- Empty-room background rebuilt locally
- Popup with on/off switch and "Snap now" button
- Keyboard shortcut (Alt+Shift+V) as backup
- Adjustable snap sensitivity, dust duration and dust direction

## Install

1. Download or clone this repository.
2. Open `chrome://extensions` and switch on **Developer mode**.
3. Click **Load unpacked** and select the folder that contains `manifest.json`.
4. Join a call on Meet, Teams or Zoom (web) with your camera on. If you were already in a call, reload the tab first.

## Use

1. Click the extension icon, press **Capture empty room**, and step out of view for a few seconds.
2. Step back in and snap your fingers (thumb and middle finger, hand clearly visible).
3. Snap again, press Alt+Shift+V, or click **Snap now** to come back.

If the snap doesn't trigger, raise **Snap sensitivity** in the popup. If it triggers by accident, lower it.

## Privacy

Everything runs inside your browser using the AI models bundled in this repository. No video, audio or images are uploaded, stored or sent anywhere, and the extension makes no network requests.

## Known limits

- While you are vanished, anyone the camera sees as a person is hidden, including someone who walks in.
- Keep the call tab visible for best performance.
- The empty room is built from what the camera has seen plus a smooth fill for unseen areas. It is not a generative image model.
- Hand-tracked snap detection has only been tested on synthetic data so far. Reports from real calls are welcome.

## Built with

[MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) (hand landmarks and selfie segmentation), running as WebAssembly inside the extension.
