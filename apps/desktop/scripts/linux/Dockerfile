# Linux build environment for the timbr desktop app (Tauri 2).
# Ubuntu 22.04: glibc 2.35, so the result runs on Ubuntu 22.04+, Debian 12+, Fedora 36+ and similar.
FROM ubuntu:22.04
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
      build-essential curl wget file git ca-certificates cmake pkg-config xz-utils \
      libwebkit2gtk-4.1-dev libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev \
      libdbus-1-dev libsecret-1-dev rpm \
    && rm -rf /var/lib/apt/lists/*
ARG NODE_VERSION=24.19.0
RUN arch=$(dpkg --print-architecture | sed 's/amd64/x64/') \
    && curl -fsSL https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-${arch}.tar.xz \
       | tar -xJ -C /usr/local --strip-components=1 \
    && npm install -g corepack@latest && corepack enable
ENV RUSTUP_HOME=/usr/local/rustup CARGO_HOME=/usr/local/cargo PATH=/usr/local/cargo/bin:$PATH
RUN curl -fsSL https://sh.rustup.rs | sh -s -- -y --profile minimal --default-toolchain stable
# linuxdeploy (AppImage) cannot mount FUSE inside a container.
ENV APPIMAGE_EXTRACT_AND_RUN=1 COREPACK_ENABLE_DOWNLOAD_PROMPT=0 CI=true
WORKDIR /src
