import type { NextConfig } from "next";

const config: NextConfig = {
  output: "export",
  basePath: process.env.STUDY_LINK_BASE_PATH ?? "",
  trailingSlash: true,
};

export default config;
