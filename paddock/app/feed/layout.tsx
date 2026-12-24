import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Community Feed",
  description:
    "Race logs, photos and track updates posted by Bangladesh Motocross Club & Academy members.",
  alternates: { canonical: "/feed" },
};

export default function FeedLayout({ children }: LayoutProps<"/feed">) {
  return children;
}
