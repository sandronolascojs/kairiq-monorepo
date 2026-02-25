import "@kairiq-monorepo/env/web";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	reactCompiler: true,
	images: {
		remotePatterns: [
			{
				protocol: "https",
				hostname: "*.mzstatic.com",
			},
			{
				protocol: "https",
				hostname: "is1-ssl.mzstatic.com",
			},
			{
				protocol: "https",
				hostname: "is2-ssl.mzstatic.com",
			},
			{
				protocol: "https",
				hostname: "is3-ssl.mzstatic.com",
			},
			{
				protocol: "https",
				hostname: "is4-ssl.mzstatic.com",
			},
			{
				protocol: "https",
				hostname: "is5-ssl.mzstatic.com",
			},
			{
				protocol: "https",
				hostname: "*.apple.com",
			},
			{
				protocol: "https",
				hostname: "*.itunes.apple.com",
			},
		],
	},
};

export default nextConfig;
