const { getDefaultConfig } = require("expo/metro-config");
const { withNativewind } = require("nativewind/metro");

/** @type {import('expo/metro-config').MetroConfig} */
const config = withNativewind(getDefaultConfig(__dirname));

const nativewindResolver = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  // Cho expo-asset dùng react-native thật, không qua lớp của NativeWind
  const isExpoAsset = /[\\/]node_modules[\\/]expo-asset[\\/]/.test(
    context.originModulePath
  );

  if (platform !== "web" && moduleName === "react-native" && isExpoAsset) {
    return context.resolveRequest(context, moduleName, platform);
  }

  const resolve = nativewindResolver ?? context.resolveRequest;
  return resolve(context, moduleName, platform);
};

module.exports = config;