#!/bin/sh
# Builds MyGoals.apk with the plain Android tools, no Gradle. On Ubuntu: apt install android-sdk-build-tools android-sdk-platform-23 dalvik-exchange zipalign apksigner openjdk-21-jdk
# Usage: KEYSTORE=my.jks KEYPASS=... ./build.sh
set -e
cd "$(dirname "$0")"
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
rm -rf build && mkdir -p build/gen build/classes
aapt2 compile --dir res -o build/res.zip
aapt2 link -o build/base.apk -I "$JAR" --manifest AndroidManifest.xml -A assets --java build/gen build/res.zip
javac -nowarn -source 8 -target 8 -encoding UTF-8 -bootclasspath "$JAR" -d build/classes $(find java build/gen -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output=build/classes.dex build/classes
(cd build && zip -q base.apk classes.dex)
zipalign -f 4 build/base.apk build/aligned.apk
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out build/MyGoals.apk build/aligned.apk
apksigner verify --verbose build/MyGoals.apk
