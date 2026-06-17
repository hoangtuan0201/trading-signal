"use client";

import React, { useEffect, useState, useRef } from "react";
import { ShieldAlert, Volume2 } from "lucide-react";

interface WhaleTrade {
  id: number;
  time: string;
  price: number;
  amount: number;
  total: number;
  isBuy: boolean;
}

export default function WhaleAlert() {
  const [trades, setTrades] = useState<WhaleTrade[]>([]);
  const [minBtc, setMinBtc] = useState<number>(0.5); // Default to 0.5 BTC (~$35k) for faster live updates
  const [whaleBuyVolume, setWhaleBuyVolume] = useState<number>(0);
  const [whaleSellVolume, setWhaleSellVolume] = useState<number>(0);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  
  const totalVolume = whaleBuyVolume + whaleSellVolume;
  const buyRatio = totalVolume > 0 ? (whaleBuyVolume / totalVolume) * 100 : 50;

  useEffect(() => {
    let isMounted = true;
    let ws: WebSocket | null = null;
    let reconnectTimeout: NodeJS.Timeout;

    const connect = () => {
      if (!isMounted) return;
      ws = new WebSocket("wss://stream.binance.com:9443/ws/btcusdt@trade");

      ws.onopen = () => {
        if (isMounted) setIsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const amount = parseFloat(data.q);
          
          if (amount >= minBtc) {
            const price = parseFloat(data.p);
            const isBuy = !data.m; // m is true = buyer is maker (sell trade), m is false = buyer is taker (buy trade)
            const total = price * amount;
            
            const date = new Date(data.T);
            const timeStr = date.toTimeString().split(" ")[0]; // HH:MM:SS

            const newTrade: WhaleTrade = {
              id: data.t, // trade ID
              time: timeStr,
              price,
              amount,
              total,
              isBuy,
            };

            if (isMounted) {
              // Update trades log while avoiding duplicate entries
              setTrades((prev) => {
                if (prev.some((t) => t.id === newTrade.id)) return prev;
                return [newTrade, ...prev.slice(0, 19)];
              });

              // Update whale session volume stats
              if (isBuy) {
                setWhaleBuyVolume((v) => v + total);
              } else {
                setWhaleSellVolume((v) => v + total);
              }
            }
          }
          if (isMounted) setIsConnected(true);
        } catch (e) {
          console.error("Error processing trade message:", e);
        }
      };

      ws.onerror = (e) => {
        console.error("WhaleAlert WebSocket error:", e);
        if (isMounted) setIsConnected(false);
      };

      ws.onclose = () => {
        if (isMounted) {
          setIsConnected(false);
          reconnectTimeout = setTimeout(connect, 3000);
        }
      };
    };

    connect();

    return () => {
      isMounted = false;
      if (ws) ws.close();
      clearTimeout(reconnectTimeout);
    };
  }, [minBtc]);

  const clearLog = () => {
    setTrades([]);
    setWhaleBuyVolume(0);
    setWhaleSellVolume(0);
  };

  return (
    <div className="glass-panel" style={{ display: "flex", flexDirection: "column", gap: "16px", flex: 1, minHeight: "350px" }}>
      {/* Header section */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <ShieldAlert size={18} style={{ color: "var(--warning-color)" }} />
          <span style={{ fontWeight: 600, fontSize: "1rem" }}>Cảnh Báo Cá Voi (Whale Alerts)</span>
          <span
            style={{
              width: "6px",
              height: "6px",
              borderRadius: "50%",
              background: isConnected ? "var(--long-color)" : "var(--short-color)",
              boxShadow: isConnected ? `0 0 6px var(${isConnected ? "--long-color" : "--short-color"})` : "none",
              display: "inline-block",
              transition: "all 0.3s ease",
            }}
            title={isConnected ? "WebSocket Connected" : "Disconnected"}
          />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Ngưỡng lọc:</label>
          <select
            value={minBtc}
            onChange={(e) => {
              setMinBtc(parseFloat(e.target.value));
              clearLog();
            }}
            style={{
              background: "#121418",
              color: "var(--text-primary)",
              border: "1px solid rgba(255,255,255,0.1)",
              padding: "4px 8px",
              borderRadius: "6px",
              fontSize: "0.75rem",
              cursor: "pointer",
              outline: "none",
            }}
          >
            <option value={0.5}>&gt; 0.5 BTC (~$35k)</option>
            <option value={1.0}>&gt; 1.0 BTC (~$70k)</option>
            <option value={1.5}>&gt; 1.5 BTC (~$100k)</option>
            <option value={3.0}>&gt; 3.0 BTC (~$200k)</option>
            <option value={5.0}>&gt; 5.0 BTC (~$350k)</option>
          </select>
          <button
            onClick={clearLog}
            style={{
              background: "transparent",
              color: "var(--text-muted)",
              border: "1px solid rgba(255,255,255,0.06)",
              padding: "4px 8px",
              borderRadius: "6px",
              fontSize: "0.75rem",
              cursor: "pointer",
            }}
          >
            Xóa
          </button>
        </div>
      </div>

      {/* Whale Ratio Stat */}
      <div style={{ background: "rgba(255,255,255,0.02)", padding: "10px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.03)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", marginBottom: "4px" }}>
          <span style={{ color: "var(--long-color)", fontWeight: 500 }}>Whale Buy: ${whaleBuyVolume.toLocaleString("en-US", { maximumFractionDigits: 0 })}</span>
          <span style={{ color: "var(--short-color)", fontWeight: 500 }}>Whale Sell: ${whaleSellVolume.toLocaleString("en-US", { maximumFractionDigits: 0 })}</span>
        </div>
        <div style={{ height: "6px", width: "100%", background: "#1b202c", borderRadius: "3px", overflow: "hidden", display: "flex" }}>
          <div style={{ width: `${buyRatio}%`, background: "var(--long-color)", height: "100%", transition: "width 0.3s" }} />
          <div style={{ width: `${100 - buyRatio}%`, background: "var(--short-color)", height: "100%", transition: "width 0.3s" }} />
        </div>
      </div>

      {/* Feed list */}
      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "8px", maxHeight: "250px", paddingRight: "4px" }}>
        {trades.length === 0 ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--text-muted)", gap: "6px" }}>
            <span style={{ fontSize: "0.8rem" }}>Đang đợi lệnh lớn giao dịch...</span>
            <span style={{ fontSize: "0.7rem", opacity: 0.7 }}>Thử chọn ngưỡng nhỏ hơn để thấy dữ liệu nhanh hơn</span>
          </div>
        ) : (
          trades.map((trade) => (
            <div
              key={trade.id}
              className="animate-slide-in"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "8px 12px",
                background: "rgba(255, 255, 255, 0.02)",
                borderRadius: "8px",
                borderLeft: `3px solid ${trade.isBuy ? "var(--long-color)" : "var(--short-color)"}`,
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontFamily: "monospace" }}>{trade.time}</span>
                  <span className={trade.isBuy ? "badge-long" : "badge-short"} style={{ fontSize: "0.6rem", padding: "1px 6px" }}>
                    {trade.isBuy ? "MUA" : "BÁN"}
                  </span>
                </div>
                <span style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                  ${trade.price.toLocaleString("en-US", { minimumFractionDigits: 1 })}
                </span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "2px" }}>
                <span style={{ fontSize: "0.8rem", fontWeight: 500, color: "var(--text-primary)" }}>
                  {trade.amount.toFixed(3)} BTC
                </span>
                <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                  ${trade.total.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
