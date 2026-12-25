import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Community Feed",
  description:
    "Race logs and track updates from Bangladesh Motocross Club & Academy.",
  alternates: { canonical: "/feed" },
};

export default function FeedLayout({ children }: LayoutProps<"/feed">) {
  return children;
}
