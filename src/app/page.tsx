"use client";

import React, { useEffect, useState } from "react";
import { Activity, ShieldCheck, Flame, RefreshCw } from "lucide-react";
import LiveChart, { Candle } from "@/components/LiveChart";
import SignalCard from "@/components/SignalCard";
import OrderBook from "@/components/OrderBook";
import WhaleAlert from "@/components/WhaleAlert";

export default function Home() {
  const [candles, setCandles] = useState<Candle[]>([]);
  const [isWsConnected, setIsWsConnected] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [timeframe, setTimeframe] = useState<"1m" | "5m" | "15m" | "1h">("1m");

  useEffect(() => {
    let isMounted = true;
    let ws: WebSocket | null = null;
    let reconnectTimeout: NodeJS.Timeout;

    const fetchInitialData = async () => {
      try {
        setIsLoading(true);
        const res = await fetch(`https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=${timeframe}&limit=150`);
        const data = await res.json();
        
        if (!isMounted) return;

        const initialCandles: Candle[] = data.map((d: any) => ({
          time: d[0] / 1000, // convert ms to seconds
          open: parseFloat(d[1]),
          high: parseFloat(d[2]),
          low: parseFloat(d[3]),
          close: parseFloat(d[4]),
        }));

        setCandles(initialCandles);
        setIsLoading(false);
        
        // Connect websocket after initial fetch
        connectWebSocket();
      } catch (e) {
        console.error("Error fetching historical klines:", e);
        if (isMounted) {
          // If REST API fails, retry after a delay or fallback to websocket directly
          reconnectTimeout = setTimeout(fetchInitialData, 3000);
        }
      }
    };

    const connectWebSocket = () => {
      if (!isMounted) return;
      
      ws = new WebSocket(`wss://stream.binance.com:9443/ws/btcusdt@kline_${timeframe}`);

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          const k = message.k;
          if (!k) return;

          const liveCandle: Candle = {
            time: k.t / 1000,
            open: parseFloat(k.o),
            high: parseFloat(k.h),
            low: parseFloat(k.l),
            close: parseFloat(k.c),
          };

          setCandles((prev) => {
            if (prev.length === 0) return [liveCandle];
            const lastCandle = prev[prev.length - 1];
            
            if (lastCandle.time === liveCandle.time) {
              // Update the current live candlestick
              return [...prev.slice(0, -1), liveCandle];
            } else {
              // Push the new candlestick and drop the oldest to keep limit 150
              return [...prev.slice(1), liveCandle];
            }
          });
          setIsWsConnected(true);
        } catch (err) {
          console.error("Error parsing websocket message:", err);
        }
      };

      ws.onerror = (e) => {
        console.error("Kline WebSocket error:", e);
        setIsWsConnected(false);
      };

      ws.onclose = () => {
        setIsWsConnected(false);
        if (isMounted) {
          reconnectTimeout = setTimeout(connectWebSocket, 3000);
        }
      };
    };

    fetchInitialData();

    return () => {
      isMounted = false;
      if (ws) ws.close();
      clearTimeout(reconnectTimeout);
    };
  }, [timeframe]);

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Premium Header */}
      <header
        style={{
          borderBottom: "1px solid var(--border-color)",
          padding: "16px 24px",
          background: "rgba(17, 20, 28, 0.8)",
          backdropFilter: "blur(12px)",
          position: "sticky",
          top: 0,
          zIndex: 10,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div
            style={{
              background: "linear-gradient(135deg, #00ffaa, #00bfff)",
              borderRadius: "10px",
              padding: "8px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 0 15px rgba(0, 255, 170, 0.3)",
            }}
          >
            <Flame size={22} style={{ color: "#08090c" }} />
          </div>
          <div>
   
            <p style={{ fontSize: "0.7rem", color: "var(--text-secondary)", fontWeight: 500 }}>
              Hệ Thống Phân Tích Điểm Long/Short BTC/USDT Live ({timeframe.toUpperCase()})
            </p>
          </div>
        </div>

        {/* System Stats */}
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          {/* Connection Status */}
          <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "rgba(255,255,255,0.03)", padding: "6px 12px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.05)" }}>
            <span
              style={{
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                background: isWsConnected ? "var(--long-color)" : "var(--short-color)",
                boxShadow: isWsConnected ? "0 0 8px var(--long-color)" : "0 0 8px var(--short-color)",
                display: "inline-block",
                transition: "all 0.3s ease",
              }}
            />
            <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 500 }}>
              {isWsConnected ? "WebSocket Connected" : "Connecting..."}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.75rem", color: "var(--text-muted)" }}>
            <ShieldCheck size={14} style={{ color: "var(--long-color)" }} />
            <span>Binance API Feed</span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main style={{ flex: 1, padding: "24px", maxWidth: "1600px", width: "100%", margin: "0 auto", display: "flex", flexDirection: "column", gap: "24px" }}>
        {isLoading ? (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "60vh", gap: "16px" }}>
            <RefreshCw size={40} className="animate-spin" style={{ color: "var(--long-color)", animation: "spin 2s linear infinite" }} />
            <span style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>Đang khởi tạo chỉ báo & dữ liệu Binance...</span>
          </div>
        ) : (
          <>
            {/* Top Grid: Chart & Signal Box */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "24px", alignItems: "stretch" }}>
              {/* Live Chart Panel - takes larger space */}
              <div style={{ gridColumn: "span 1", flexGrow: 2, display: "flex", minWidth: "60%", flexDirection: "column" }}>
                <LiveChart candles={candles} timeframe={timeframe} onTimeframeChange={setTimeframe} />
              </div>

              {/* Signal Panel */}
              <div style={{ display: "flex", flexDirection: "column", flexGrow: 1 }}>
                <SignalCard candles={candles} timeframe={timeframe} />
              </div>
            </div>

            {/* Bottom Grid: Order Book & Whale Alert */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "24px" }}>
              <OrderBook />
              <WhaleAlert />
            </div>
          </>
        )}
      </main>

      {/* Footer */}
      <footer style={{ borderTop: "1px solid var(--border-color)", padding: "16px 24px", textAlign: "center", background: "rgba(17, 20, 28, 0.4)" }}>

      </footer>
    </div>
  );
}
