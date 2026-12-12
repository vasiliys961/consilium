/** @type {import('next').NextConfig} */
const nextConfig = { distDir:process.env.CONSILIUM_PROTOCOL_BUILD==='1'?'.next-protocol-build':'.next', reactStrictMode: true, webpack(config) { config.resolve.alias = {...config.resolve.alias, "onnxruntime-node": false, sharp: false}; return config; } };

module.exports = nextConfig;
