"use client";

import React, { useEffect, useState } from "react";
import { ArrowDownUp } from "lucide-react";

interface DepthLevel {
  price: number;
  amount: number;
  total: number;
}

export default function OrderBook() {
  const [bids, setBids] = useState<DepthLevel[]>([]);
  const [asks, setAsks] = useState<DepthLevel[]>([]);
  const [buyPressure, setBuyPressure] = useState<number>(50); // percentage
  const [error, setError] = useState<boolean>(false);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimeout: NodeJS.Timeout;

    const connect = () => {
      ws = new WebSocket("wss://stream.binance.com:9443/ws/btcusdt@depth20@100ms");

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.bids && data.asks) {
            // Process Bids (buy orders)
            let totalBidVolume = 0;
            const processedBids: DepthLevel[] = data.bids.slice(0, 8).map((bid: [string, string]) => {
              const price = parseFloat(bid[0]);
              const amount = parseFloat(bid[1]);
              const total = price * amount;
              totalBidVolume += total;
              return { price, amount, total };
            });

            // Process Asks (sell orders)
            let totalAskVolume = 0;
            const processedAsks: DepthLevel[] = data.asks.slice(0, 8).map((ask: [string, string]) => {
              const price = parseFloat(ask[0]);
              const amount = parseFloat(ask[1]);
              const total = price * amount;
              totalAskVolume += total;
              return { price, amount, total };
            });

            setBids(processedBids);
            setAsks(processedAsks);

            // Calculate buying vs selling pressure ratio
            const sumVolume = totalBidVolume + totalAskVolume;
            if (sumVolume > 0) {
              const pressure = (totalBidVolume / sumVolume) * 100;
              setBuyPressure(pressure);
            }
            setError(false);
          }
        } catch (e) {
          console.error("Error parsing order book depth data:", e);
        }
      };

      ws.onerror = (e) => {
        console.error("OrderBook WebSocket error:", e);
        setError(true);
      };

      ws.onclose = () => {
        // Reconnect after 3 seconds
        reconnectTimeout = setTimeout(connect, 3000);
      };
    };

    connect();

    return () => {
      if (ws) ws.close();
      clearTimeout(reconnectTimeout);
    };
  }, []);

  // Calculate max totals to draw relative depth bar backgrounds
  const maxBidTotal = bids.reduce((max, b) => Math.max(max, b.total), 0) || 1;
  const maxAskTotal = asks.reduce((max, a) => Math.max(max, a.total), 0) || 1;

  return (
    <div className="glass-panel" style={{ display: "flex", flexDirection: "column", gap: "16px", flex: 1, minWidth: "300px" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <ArrowDownUp size={18} style={{ color: "var(--text-secondary)" }} />
          <span style={{ fontWeight: 600, fontSize: "1rem" }}>Lực Mua / Bán & Sổ Lệnh</span>
        </div>
        {error && <span style={{ fontSize: "0.75rem", color: "var(--short-color)" }}>Mất kết nối...</span>}
      </div>

      {/* Pressure Meter */}
      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", fontWeight: 600 }}>
          <span style={{ color: "var(--long-color)" }}>LONG (BUY) {buyPressure.toFixed(1)}%</span>
          <span style={{ color: "var(--short-color)" }}>{(100 - buyPressure).toFixed(1)}% SHORT (SELL)</span>
        </div>
        {/* Track bar */}
        <div style={{ height: "10px", width: "100%", background: "#1b202c", borderRadius: "5px", overflow: "hidden", display: "flex" }}>
          <div
            style={{
              width: `${buyPressure}%`,
              background: "linear-gradient(90deg, #00bfff, #00ffaa)",
              height: "100%",
              transition: "width 0.3s ease",
            }}
          />
          <div
            style={{
              width: `${100 - buyPressure}%`,
              background: "linear-gradient(90deg, #ff3366, #ff0055)",
              height: "100%",
              transition: "width 0.3s ease",
            }}
          />
        </div>
      </div>

      {/* Order Book Tables Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", minHeight: "220px" }}>
        {/* Bids Column (Buy orders, green) */}
        <div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", fontSize: "0.75rem", color: "var(--text-secondary)", borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: "4px", marginBottom: "4px" }}>
            <span>Giá (USDT)</span>
            <span style={{ textAlign: "right" }}>Số lượng (BTC)</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {bids.map((bid, i) => {
              const depthPct = (bid.total / maxBidTotal) * 100;
              return (
                <div
                  key={`bid-${i}`}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    fontSize: "0.8rem",
                    padding: "4px 0",
                    position: "relative",
                  }}
                >
                  {/* Depth background bar */}
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      bottom: 0,
                      right: 0,
                      width: `${depthPct}%`,
                      backgroundColor: "rgba(0, 255, 170, 0.04)",
                      pointerEvents: "none",
                      zIndex: 0,
                    }}
                  />
                  <span style={{ color: "var(--long-color)", fontWeight: 500, zIndex: 1 }}>
                    {bid.price.toLocaleString("en-US", { minimumFractionDigits: 1 })}
                  </span>
                  <span style={{ textAlign: "right", color: "var(--text-primary)", zIndex: 1 }}>
                    {bid.amount.toFixed(4)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Asks Column (Sell orders, red) */}
        <div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", fontSize: "0.75rem", color: "var(--text-secondary)", borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: "4px", marginBottom: "4px" }}>
            <span>Giá (USDT)</span>
            <span style={{ textAlign: "right" }}>Số lượng (BTC)</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {asks.map((ask, i) => {
              const depthPct = (ask.total / maxAskTotal) * 100;
              return (
                <div
                  key={`ask-${i}`}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    fontSize: "0.8rem",
                    padding: "4px 0",
                    position: "relative",
                  }}
                >
                  {/* Depth background bar */}
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      bottom: 0,
                      left: 0,
                      width: `${depthPct}%`,
                      backgroundColor: "rgba(255, 51, 102, 0.04)",
                      pointerEvents: "none",
                      zIndex: 0,
                    }}
                  />
                  <span style={{ color: "var(--short-color)", fontWeight: 500, zIndex: 1 }}>
                    {ask.price.toLocaleString("en-US", { minimumFractionDigits: 1 })}
                  </span>
                  <span style={{ textAlign: "right", color: "var(--text-primary)", zIndex: 1 }}>
                    {ask.amount.toFixed(4)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
