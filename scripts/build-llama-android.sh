#!/usr/bin/env bash
# Builds llama.cpp for Android (baseline armv8-a for arm64-v8a, plus 32-bit armeabi-v7a
# and x86_64 for emulators) and packages the native libraries into the app.
# llama.cpp source is cloned at a pinned tag into android/llama.cpp, which is NOT committed.
# Usage: scripts/build-llama-android.sh [abis...]   (default: arm64-v8a armeabi-v7a)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
ANDROID_NDK_HOME="${ANDROID_NDK_HOME:-$(ls -d "$ANDROID_HOME"/ndk/* 2>/dev/null | sort -V | tail -1)}"
CMAKE="${CMAKE:-$(ls "$ANDROID_HOME"/cmake/*/bin/cmake 2>/dev/null | sort -V | tail -1)}"
if [ -z "${ANDROID_NDK_HOME:-}" ] || [ -z "${CMAKE:-}" ]; then
  echo "Android NDK and CMake are required. Install them with sdkmanager:"
  echo "  sdkmanager 'ndk;26.1.10909125' 'cmake;3.22.1'"
  exit 1
fi
TAG="${LLAMA_TAG:-b4568}"
SRC="${LLAMA_SRC:-$ROOT/android/llama.cpp}"
BUILD_ROOT="${LLAMA_BUILD_DIR:-/tmp/ultron-llama-android}"
ABIS="${*:-arm64-v8a armeabi-v7a}"
TOOLCHAIN="$ANDROID_NDK_HOME/toolchains/llvm/prebuilt/linux-x86_64"

if [ ! -d "$SRC/include" ] || [ ! -f "$SRC/include/llama.h" ]; then
  rm -rf "$SRC"
  mkdir -p "$(dirname "$SRC")"
  git clone --depth 1 --branch "$TAG" https://github.com/ggml-org/llama.cpp "$SRC"
fi

for ABI in $ABIS; do
  echo "=== Building llama.cpp for $ABI (baseline CPU features, no native tuning) ==="
  B="$BUILD_ROOT/$ABI"
  rm -rf "$B"
  "$CMAKE" -G "Unix Makefiles" -S "$SRC" -B "$B" \
    -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_TOOLCHAIN_FILE="$ANDROID_NDK_HOME/build/cmake/android.toolchain.cmake" \
    -DANDROID_ABI="$ABI" \
    -DANDROID_PLATFORM=android-24 \
    -DBUILD_SHARED_LIBS=ON \
    -DLLAMA_BUILD_TESTS=OFF \
    -DLLAMA_BUILD_EXAMPLES=OFF \
    -DLLAMA_BUILD_TOOLS=OFF \
    -DLLAMA_BUILD_SERVER=OFF \
    -DLLAMA_BUILD_COMMON=OFF \
    -DLLAMA_CURL=OFF \
    -DGGML_OPENMP=OFF \
    -DGGML_NATIVE=OFF \
    -DGGML_LLAMAFILE=OFF \
    -DGGML_CCACHE=OFF
  "$CMAKE" --build "$B" --target llama -- -j2

  LIBDIR="$ROOT/android/app/src/main/jniLibs/$ABI"
  rm -rf "$LIBDIR"
  mkdir -p "$LIBDIR"
  find "$B" -maxdepth 4 -name '*.so' -exec cp -v {} "$LIBDIR/" \;

  case "$ABI" in
    arm64-v8a)   TRIPLE=aarch64-linux-android;       CXXP=aarch64-linux-android ;;
    armeabi-v7a) TRIPLE=arm-linux-androideabi;       CXXP=armv7a-linux-androideabi ;;
    x86_64)      TRIPLE=x86_64-linux-android;        CXXP=x86_64-linux-android ;;
    *) echo "Unsupported ABI $ABI"; exit 1 ;;
  esac
  cp "$TOOLCHAIN/sysroot/usr/lib/$TRIPLE/libc++_shared.so" "$LIBDIR/" 2>/dev/null || true
  echo "=== Building JNI wrapper for $ABI ==="
  # shellcheck disable=SC2086
  "$TOOLCHAIN/bin/${CXXP}24-clang++" -shared -fPIC -O2 -std=c++17 \
    -I"$SRC/include" -I"$SRC/ggml/include" \
    "$ROOT/android/app/src/main/cpp/LlamaJni.cpp" \
    -L"$LIBDIR" -lllama -llog -Wl,-soname,libultron_llama.so \
    -o "$LIBDIR/libultron_llama.so"
  ls -lh "$LIBDIR"
done
echo "LLAMA_ANDROID_BUILD_DONE"
