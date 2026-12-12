// craco.config.js
const path = require("path");

module.exports = {
  webpack: {
    configure: (webpackConfig) => {
      const axiosRoot = path.dirname(require.resolve("axios/package.json"));

      // CRA shares a single ESLint result cache between the dev server and
      // production builds. Concurrent runs can restore stale formatting errors.
      // Keep lint checks enabled and always read the current source files.
      webpackConfig.plugins.forEach((plugin) => {
        if (plugin.constructor.name === "ESLintWebpackPlugin") {
          plugin.options.cache = false;
        }
      });

      webpackConfig.resolve = webpackConfig.resolve || {};
      webpackConfig.resolve.alias = {
        ...(webpackConfig.resolve.alias || {}),
        axios: path.join(axiosRoot, "dist/esm/axios.js"),
      };

      webpackConfig.module.rules.push({
        test: /\.m?js$/,
        resolve: {
          fullySpecified: false,
        },
      });

      // MapLibre 6 ships a separate module worker. Emit it as an asset and
      // configure its URL explicitly; its dynamic default URL cannot be bundled.
      webpackConfig.module.rules.push(
        { test: /maplibre-gl\.mjs$/, parser: { url: false } },
        { test: /maplibre-gl-worker\.mjs$/, type: "asset/resource" },
      );
      const sourceRules = webpackConfig.module.rules.find((rule) => rule.oneOf);
      if (sourceRules) {
        sourceRules.oneOf.unshift({ test: /\.cjs$/, type: "javascript/auto" });
      }

      // Source-map-loader'ni mediapipe fayllaridan istisno qilish
      webpackConfig.module.rules.forEach((rule) => {
        if (rule.loader && rule.loader.includes("source-map-loader")) {
          rule.exclude = /@mediapipe/;
        }
      });
      return webpackConfig;
    },
  },
  devServer: (config) => {
    if (Array.isArray(config.allowedHosts)) {
      config.allowedHosts = config.allowedHosts.filter(Boolean);
      if (!config.allowedHosts.length) config.allowedHosts = ["localhost", "127.0.0.1"];
    }
    const before = config.onBeforeSetupMiddleware;
    const after = config.onAfterSetupMiddleware;
    delete config.onBeforeSetupMiddleware;
    delete config.onAfterSetupMiddleware;
    if (config.https) {
      config.server = { type: "https", options: config.https === true ? {} : config.https };
    }
    delete config.https;
    if (config.proxy && !Array.isArray(config.proxy)) {
      config.proxy = Object.entries(config.proxy).map(([context, settings]) => ({ context: [context], ...settings }));
    }
    config.setupMiddlewares = (middlewares, server) => {
      // CRA's hooks register middleware via app.use. Preserve their ordering
      // when adapting to the current webpack-dev-server setupMiddlewares API.
      if (before) before(server);
      if (after) {
        const trailing = [];
        after({ ...server, app: { use: (middleware) => trailing.push(middleware) } });
        middlewares.push(...trailing);
      }
      return middlewares;
    };
    return config;
  },
  jest: {
    configure: {
      moduleNameMapper: {
        "^@mediapipe/tasks-vision$": "<rootDir>/src/__mocks__/mediapipe.js",
      },
    },
  },
};
