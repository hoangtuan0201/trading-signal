import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: " Crypto Engine - Live BTC Long/Short Signals",
  description: "Phân tích dữ liệu Bitcoin trực tiếp thời gian thực, tính toán RSI, MACD, Bollinger Bands để đưa ra tín hiệu giao dịch Long/Short đẹp nhất.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
