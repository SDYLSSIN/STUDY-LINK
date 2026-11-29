import type { NextConfig } from "next";

const config: NextConfig = {
  output: "export",
  basePath: process.env.GITHUB_ACTIONS ? "/STUDY-LINK" : "",
  trailingSlash: true,
};

export default config;
