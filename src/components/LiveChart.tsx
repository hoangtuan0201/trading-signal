"use client";

import React, { useEffect, useRef, useState } from "react";
import { createChart, ColorType, IChartApi, ISeriesApi, LineStyle, CandlestickSeries, LineSeries } from "lightweight-charts";
import { Eye, EyeOff, TrendingUp } from "lucide-react";
import { calculateEMA, calculateBollingerBands } from "@/utils/indicators";

export interface Candle {
  time: number; // in seconds
  open: number;
  high: number;
  low: number;
  close: number;
}

interface LiveChartProps {
  candles: Candle[];
  timeframe: "1m" | "5m" | "15m" | "1h";
  onTimeframeChange: (tf: "1m" | "5m" | "15m" | "1h") => void;
}

export default function LiveChart({ candles, timeframe, onTimeframeChange }: LiveChartProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  
  // Series references
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const ema9SeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
  const ema21SeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
  const bbUpperSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
  const bbMiddleSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
  const bbLowerSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);

  // Overlay toggles
  const [showEma9, setShowEma9] = useState(true);
  const [showEma21, setShowEma21] = useState(true);
  const [showBB, setShowBB] = useState(true);

  // Current price state
  const latestPrice = candles.length > 0 ? candles[candles.length - 1].close : 0;
  const prevPrice = candles.length > 1 ? candles[candles.length - 2].close : 0;
  const priceChange = latestPrice - prevPrice;
  const isUp = priceChange >= 0;

  useEffect(() => {
    if (!chartContainerRef.current) return;

    // Create chart
    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: "#11141c" },
        textColor: "#9098b1",
        fontSize: 12,
        fontFamily: "'Outfit', sans-serif",
      },
      grid: {
        vertLines: { color: "rgba(255, 255, 255, 0.03)" },
        horzLines: { color: "rgba(255, 255, 255, 0.03)" },
      },
      crosshair: {
        mode: 1, // Normal
        vertLine: {
          color: "rgba(255, 255, 255, 0.2)",
          width: 1,
          style: 3, // Dotted
        },
        horzLine: {
          color: "rgba(255, 255, 255, 0.2)",
          width: 1,
          style: 3,
        },
      },
      timeScale: {
        borderColor: "rgba(255, 255, 255, 0.06)",
        timeVisible: true,
        secondsVisible: false,
      },
      rightPriceScale: {
        borderColor: "rgba(255, 255, 255, 0.06)",
        autoScale: true,
      },
      width: chartContainerRef.current.clientWidth,
      height: 400,
    });

    chartRef.current = chart;

    // Add Candlestick Series
    const candlestickSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#00ffaa",
      downColor: "#ff3366",
      borderVisible: false,
      wickUpColor: "#00ffaa",
      wickDownColor: "#ff3366",
    });
    candleSeriesRef.current = candlestickSeries;

    // Add EMA Series
    const ema9Series = chart.addSeries(LineSeries, {
      color: "#ffaa00",
      lineWidth: 2,
      title: "EMA 9",
      visible: showEma9,
    });
    ema9SeriesRef.current = ema9Series;

    const ema21Series = chart.addSeries(LineSeries, {
      color: "#00bfff",
      lineWidth: 2,
      title: "EMA 21",
      visible: showEma21,
    });
    ema21SeriesRef.current = ema21Series;

    // Add Bollinger Bands Series
    const bbUpperSeries = chart.addSeries(LineSeries, {
      color: "rgba(255, 51, 102, 0.4)",
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      title: "BB Upper",
      visible: showBB,
    });
    bbUpperSeriesRef.current = bbUpperSeries;

    const bbMiddleSeries = chart.addSeries(LineSeries, {
      color: "rgba(144, 152, 177, 0.3)",
      lineWidth: 1,
      lineStyle: LineStyle.Dotted,
      title: "BB Basis",
      visible: showBB,
    });
    bbMiddleSeriesRef.current = bbMiddleSeries;

    const bbLowerSeries = chart.addSeries(LineSeries, {
      color: "rgba(0, 255, 170, 0.4)",
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      title: "BB Lower",
      visible: showBB,
    });
    bbLowerSeriesRef.current = bbLowerSeries;

    // Resize handler
    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
        });
      }
    };
    window.addEventListener("resize", handleResize);

    // Initial scale adjustment
    chart.timeScale().fitContent();

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
    };
  }, []);

  // Update data when candles change
  useEffect(() => {
    if (!candleSeriesRef.current || candles.length === 0) return;

    // Set Candlesticks
    candleSeriesRef.current.setData(candles as any);

    // Calculate & Set EMA 9
    const closes = candles.map((c) => c.close);
    const ema9Values = calculateEMA(closes, 9);
    const ema9Data = candles.map((candle, index) => ({
      time: candle.time as any,
      value: ema9Values[index],
    }));
    if (ema9SeriesRef.current) {
      ema9SeriesRef.current.setData(ema9Data as any);
    }

    // Calculate & Set EMA 21
    const ema21Values = calculateEMA(closes, 21);
    const ema21Data = candles.map((candle, index) => ({
      time: candle.time as any,
      value: ema21Values[index],
    }));
    if (ema21SeriesRef.current) {
      ema21SeriesRef.current.setData(ema21Data as any);
    }

    // Calculate & Set Bollinger Bands
    const bb = calculateBollingerBands(closes, 20, 2);
    const bbUpperData = candles.map((candle, index) => ({
      time: candle.time as any,
      value: bb.upper[index],
    }));
    const bbMiddleData = candles.map((candle, index) => ({
      time: candle.time as any,
      value: bb.middle[index],
    }));
    const bbLowerData = candles.map((candle, index) => ({
      time: candle.time as any,
      value: bb.lower[index],
    }));

    if (bbUpperSeriesRef.current && bbMiddleSeriesRef.current && bbLowerSeriesRef.current) {
      bbUpperSeriesRef.current.setData(bbUpperData as any);
      bbMiddleSeriesRef.current.setData(bbMiddleData as any);
      bbLowerSeriesRef.current.setData(bbLowerData as any);
    }
  }, [candles]);

  // Update visibility when toggles change
  useEffect(() => {
    if (ema9SeriesRef.current) ema9SeriesRef.current.applyOptions({ visible: showEma9 });
  }, [showEma9]);

  useEffect(() => {
    if (ema21SeriesRef.current) ema21SeriesRef.current.applyOptions({ visible: showEma21 });
  }, [showEma21]);

  useEffect(() => {
    if (bbUpperSeriesRef.current && bbMiddleSeriesRef.current && bbLowerSeriesRef.current) {
      bbUpperSeriesRef.current.applyOptions({ visible: showBB });
      bbMiddleSeriesRef.current.applyOptions({ visible: showBB });
      bbLowerSeriesRef.current.applyOptions({ visible: showBB });
    }
  }, [showBB]);

  return (
    <div className="glass-panel" style={{ display: "flex", flexDirection: "column", gap: "16px", flex: 1 }}>
      {/* Header Info */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <TrendingUp size={24} style={{ color: "#00ffaa" }} />
            <span style={{ fontSize: "1.25rem", fontWeight: 700, letterSpacing: "0.5px" }}>BTC/USDT</span>
          </div>
          <span className="badge-long" style={{ fontSize: "0.7rem", verticalAlign: "middle" }}>Real-time {timeframe}</span>

          {/* Timeframe Switcher Selector */}
          <div style={{ display: "flex", gap: "4px", background: "rgba(255,255,255,0.02)", padding: "3px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.05)" }}>
            {(["1m", "5m", "15m", "1h"] as const).map((tf) => (
              <button
                key={tf}
                onClick={() => onTimeframeChange(tf)}
                style={{
                  background: timeframe === tf ? "linear-gradient(135deg, #00ffaa, #00bfff)" : "transparent",
                  color: timeframe === tf ? "#08090c" : "#9098b1",
                  border: "none",
                  padding: "4px 10px",
                  borderRadius: "5px",
                  cursor: "pointer",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  transition: "all 0.2s ease",
                }}
              >
                {tf.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Indicator Toggles */}
        <div style={{ display: "flex", gap: "10px" }}>
          <button
            onClick={() => setShowEma9(!showEma9)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              background: showEma9 ? "rgba(255, 170, 0, 0.15)" : "transparent",
              color: showEma9 ? "#ffaa00" : "#9098b1",
              border: `1px solid ${showEma9 ? "#ffaa00" : "rgba(255, 255, 255, 0.1)"}`,
              padding: "6px 12px",
              borderRadius: "8px",
              cursor: "pointer",
              fontSize: "0.8rem",
              fontWeight: 500,
              transition: "all 0.2s ease",
            }}
          >
            {showEma9 ? <Eye size={14} /> : <EyeOff size={14} />} EMA 9
          </button>

          <button
            onClick={() => setShowEma21(!showEma21)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              background: showEma21 ? "rgba(0, 191, 255, 0.15)" : "transparent",
              color: showEma21 ? "#00bfff" : "#9098b1",
              border: `1px solid ${showEma21 ? "#00bfff" : "rgba(255, 255, 255, 0.1)"}`,
              padding: "6px 12px",
              borderRadius: "8px",
              cursor: "pointer",
              fontSize: "0.8rem",
              fontWeight: 500,
              transition: "all 0.2s ease",
            }}
          >
            {showEma21 ? <Eye size={14} /> : <EyeOff size={14} />} EMA 21
          </button>

          <button
            onClick={() => setShowBB(!showBB)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              background: showBB ? "rgba(0, 255, 170, 0.1)" : "transparent",
              color: showBB ? "#00ffaa" : "#9098b1",
              border: `1px solid ${showBB ? "rgba(0, 255, 170, 0.3)" : "rgba(255, 255, 255, 0.1)"}`,
              padding: "6px 12px",
              borderRadius: "8px",
              cursor: "pointer",
              fontSize: "0.8rem",
              fontWeight: 500,
              transition: "all 0.2s ease",
            }}
          >
            {showBB ? <Eye size={14} /> : <EyeOff size={14} />} Bollinger Bands
          </button>
        </div>
      </div>

      {/* Live Prices summary bar */}
      <div style={{ display: "flex", gap: "24px", background: "rgba(255,255,255,0.02)", padding: "10px 16px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.03)" }}>
        <div>
          <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", display: "block" }}>LIVE PRICE</span>
          <span style={{ fontSize: "1.4rem", fontWeight: 700, color: isUp ? "var(--long-color)" : "var(--short-color)", transition: "color 0.2s" }}>
            ${latestPrice.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
        <div>
          <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", display: "block" }}>{timeframe} CHANGE</span>
          <span style={{ fontSize: "1.4rem", fontWeight: 700, color: isUp ? "var(--long-color)" : "var(--short-color)" }}>
            {isUp ? "+" : ""}{priceChange.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT
          </span>
        </div>
      </div>

      {/* Chart container */}
      <div ref={chartContainerRef} style={{ width: "100%", height: "400px", position: "relative" }} />
    </div>
  );
}
