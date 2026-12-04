# Reproduce frozen V4

First run `python3 -m scratch.verify_release` and `python3 -m scratch.verify_public_evidence` from the repository root. These checks require no model credentials.

For the independent byte-level rebuild, start from a clean Missing Scratch checkout and run this command with Python 3.14 and Docker Desktop or a Docker daemon with ARM64 build support:

```sh
python3.14 -m scratch.reproduce datasets/v4 --revision ab5b79ddd6345f803efb6636110e6a5c93bdc0e0 --platform linux/arm64 --record rebuild-v4.json
```

The wrapper archives the pinned commit, builds the generator stage without cache, and checks the resulting manifest and every PNG byte against V4. The build targets Linux ARM64. On another host architecture, Docker needs working ARM64 emulation.

A pass requires manifest SHA256 `b1bb924611d7c0ef40a68d961309fa939f67535edd72f7a795e2c50859378423` and 200 matching images. Share `rebuild-v4.json` with the team. With the operator’s permission, record who ran it and keep the new output alongside the original record. Failed runs also emit a JSON record and exit with a failing status.

The no-cache Linux ARM64 build matched the release on an Apple Silicon host. A native macOS render reproduced the decoded pixels of all 200 scenes, but all 200 PNG file hashes differed. The only changed manifest field was the image hash. In case 0000-0, only the compressed PNG image data differed and it decompressed to the same bytes. The macOS and Linux Pillow builds report different zlib codecs. Use the pinned Linux generator for byte verification. The site build overlays the frozen assets and serves the original V4 manifest on every platform.

A coordinator can check an incoming record with `python3.14 -m scratch.rebuild_record rebuild-v4.json`. It checks the pinned source, platform, hash, file count, timestamp, and tool versions. Confirm directly with the teammate that they ran the command in their own environment before publishing it as independent.
