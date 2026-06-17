"use client";

import React, { useEffect, useState, useRef } from "react";
import { Bell, BellOff, Info, ArrowUpCircle, ArrowDownCircle, AlertTriangle } from "lucide-react";
import { Candle } from "./LiveChart";
import { calculateEMA, calculateRSI, calculateBollingerBands, calculateMACD, calculateATR } from "@/utils/indicators";

interface SignalCardProps {
  candles: Candle[];
  timeframe?: "1m" | "5m" | "15m" | "1h";
}

export type TradeSignal = "STRONG_LONG" | "LONG" | "NEUTRAL" | "SHORT" | "STRONG_SHORT";

export default function SignalCard({ candles, timeframe = "1m" }: SignalCardProps) {
  const [rsi, setRsi] = useState<number>(50);
  const [macd, setMacd] = useState<{ macd: number; signal: number; hist: number }>({ macd: 0, signal: 0, hist: 0 });
  const [bb, setBb] = useState<{ upper: number; middle: number; lower: number }>({ upper: 0, middle: 0, lower: 0 });
  const [ema9, setEma9] = useState<number>(0);
  const [ema21, setEma21] = useState<number>(0);
  const [signal, setSignal] = useState<TradeSignal>("NEUTRAL");
  const [score, setScore] = useState<number>(0); // -5 to +5
  const [audioEnabled, setAudioEnabled] = useState<boolean>(true);
  
  // TP/SL targets
  const [entryPrice, setEntryPrice] = useState<number | null>(null);
  const [takeProfit, setTakeProfit] = useState<number | null>(null);
  const [stopLoss, setStopLoss] = useState<number | null>(null);

  // Email alert sending state
  const [emailSendingStatus, setEmailSendingStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [lastEmailSentTime, setLastEmailSentTime] = useState<Date | null>(null);
  
  const prevSignalRef = useRef<TradeSignal>("NEUTRAL");
  const lastSentSignalRef = useRef<{ signal: TradeSignal; time: number }>({ signal: "NEUTRAL", time: 0 });

  // Function to call route handler /api/alert
  const triggerEmailAlert = async (sig: TradeSignal, price: number, entry: number, tp: number, sl: number) => {
    try {
      const res = await fetch("/api/alert", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ signal: sig, price, entry, tp, sl }),
      });
      const data = await res.json();
      if (data.success) {
        setEmailSendingStatus("sent");
        setLastEmailSentTime(new Date());
      } else {
        setEmailSendingStatus("error");
      }
    } catch (err) {
      console.error("Failed to send email alert:", err);
      setEmailSendingStatus("error");
    }
  };



  // Play Web Audio notification
  const playSound = (isLong: boolean) => {
    if (!audioEnabled || typeof window === "undefined") return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const gainNode = audioCtx.createGain();
      gainNode.connect(audioCtx.destination);

      if (isLong) {
        // Bullish Chime (rising tones C5 -> E5 -> G5)
        const now = audioCtx.currentTime;
        gainNode.gain.setValueAtTime(0.08, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

        const osc1 = audioCtx.createOscillator();
        osc1.type = "sine";
        osc1.frequency.setValueAtTime(523.25, now); // C5
        osc1.frequency.setValueAtTime(659.25, now + 0.15); // E5
        osc1.frequency.setValueAtTime(783.99, now + 0.3); // G5
        osc1.connect(gainNode);
        osc1.start(now);
        osc1.stop(now + 0.6);
      } else {
        // Bearish Warning (saw wave falling pitch A3 -> D3)
        const now = audioCtx.currentTime;
        gainNode.gain.setValueAtTime(0.06, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

        const osc2 = audioCtx.createOscillator();
        osc2.type = "triangle";
        osc2.frequency.setValueAtTime(220.00, now); // A3
        osc2.frequency.linearRampToValueAtTime(146.83, now + 0.4); // D3
        osc2.connect(gainNode);
        osc2.start(now);
        osc2.stop(now + 0.5);
      }
    } catch (e) {
      console.error("Web Audio error:", e);
    }
  };

  useEffect(() => {
    if (candles.length < 30) return;

    const closes = candles.map((c) => c.close);
    const lastIdx = closes.length - 1;
    const currentPrice = closes[lastIdx];

    // 1. Calculate RSI (14)
    const rsiValues = calculateRSI(closes, 14);
    const currentRsi = rsiValues[lastIdx];
    setRsi(currentRsi);

    // 2. Calculate EMA 9 & EMA 21
    const ema9Values = calculateEMA(closes, 9);
    const ema21Values = calculateEMA(closes, 21);
    const currentEma9 = ema9Values[lastIdx];
    const currentEma21 = ema21Values[lastIdx];
    setEma9(currentEma9);
    setEma21(currentEma21);

    // 3. Calculate Bollinger Bands (20, 2)
    const bbValues = calculateBollingerBands(closes, 20, 2);
    const currentBbUpper = bbValues.upper[lastIdx];
    const currentBbMiddle = bbValues.middle[lastIdx];
    const currentBbLower = bbValues.lower[lastIdx];
    setBb({ upper: currentBbUpper, middle: currentBbMiddle, lower: currentBbLower });

    // 4. Calculate MACD
    const macdValues = calculateMACD(closes);
    const currentMacd = macdValues.macdLine[lastIdx];
    const currentSignalLine = macdValues.signalLine[lastIdx];
    const currentHist = macdValues.histogram[lastIdx];
    setMacd({ macd: currentMacd, signal: currentSignalLine, hist: currentHist });

    // 5. Signal Scoring Logic
    let currentScore = 0;

    // RSI criteria
    if (currentRsi < 30) currentScore += 2;
    else if (currentRsi < 20) currentScore += 3;
    else if (currentRsi > 70) currentScore -= 2;
    else if (currentRsi > 80) currentScore -= 3;

    // Bollinger Bands criteria
    if (currentPrice <= currentBbLower) currentScore += 2;
    else if (currentPrice >= currentBbUpper) currentScore -= 2;

    // EMA Cross / Trend criteria
    if (currentEma9 > currentEma21) {
      currentScore += 1;
      // Bullish EMA Crossover check
      if (ema9Values[lastIdx - 1] <= ema21Values[lastIdx - 1]) {
        currentScore += 2; // Bullish cross
      }
    } else if (currentEma9 < currentEma21) {
      currentScore -= 1;
      // Bearish EMA Crossover check
      if (ema9Values[lastIdx - 1] >= ema21Values[lastIdx - 1]) {
        currentScore -= 2; // Death cross
      }
    }

    // MACD Crossover check
    if (currentHist > 0 && macdValues.histogram[lastIdx - 1] <= 0) {
      currentScore += 2; // Bullish crossover
    } else if (currentHist < 0 && macdValues.histogram[lastIdx - 1] >= 0) {
      currentScore -= 2; // Bearish crossover
    }

    setScore(currentScore);

    // Translate score to signal
    let newSignal: TradeSignal = "NEUTRAL";
    if (currentScore >= 4) newSignal = "STRONG_LONG";
    else if (currentScore >= 2) newSignal = "LONG";
    else if (currentScore <= -4) newSignal = "STRONG_SHORT";
    else if (currentScore <= -2) newSignal = "SHORT";

    setSignal(newSignal);

    // Calculate TP/SL targets if signal is active
    let calculatedEntry = currentPrice;
    let calculatedSL = 0;
    let calculatedTP = 0;

    if (newSignal !== "NEUTRAL") {
      // Calculate ATR (14)
      const atrValues = calculateATR(candles, 14);
      const currentAtr = atrValues[lastIdx] || currentPrice * 0.005; // fallback to 0.5% if ATR is 0
      
      // Define timeframe-specific min/max SL percentages
      let minSLPercent = 0.005; // 0.5% (default for 1m)
      let maxSLPercent = 0.015; // 1.5%
      
      if (timeframe === "5m") {
        minSLPercent = 0.008; // 0.8%
        maxSLPercent = 0.025; // 2.5%
      } else if (timeframe === "15m") {
        minSLPercent = 0.012; // 1.2%
        maxSLPercent = 0.035; // 3.5%
      } else if (timeframe === "1h") {
        minSLPercent = 0.02;  // 2.0%
        maxSLPercent = 0.06;  // 6.0%
      }
      
      // Base SL distance = 2.0 * ATR
      let slDistance = 2.0 * currentAtr;
      
      // Constrain SL distance using min/max percentages of entry price
      const minSLDistance = currentPrice * minSLPercent;
      const maxSLDistance = currentPrice * maxSLPercent;
      slDistance = Math.min(Math.max(slDistance, minSLDistance), maxSLDistance);
      
      if (newSignal === "STRONG_LONG" || newSignal === "LONG") {
        calculatedSL = currentPrice - slDistance;
        calculatedTP = currentPrice + slDistance * 1.5; // Risk-to-Reward 1:1.5
      } else if (newSignal === "STRONG_SHORT" || newSignal === "SHORT") {
        calculatedSL = currentPrice + slDistance;
        calculatedTP = currentPrice - slDistance * 1.5; // Risk-to-Reward 1:1.5
      }
    }

    if (newSignal !== "NEUTRAL") {
      setEntryPrice(calculatedEntry);
      setStopLoss(calculatedSL);
      setTakeProfit(calculatedTP);
    } else {
      setEntryPrice(null);
      setStopLoss(null);
      setTakeProfit(null);
    }

    // Email alert triggering logic for STRONG signals
    if (newSignal === "STRONG_LONG" || newSignal === "STRONG_SHORT") {
      const timeSinceLastSend = Date.now() - lastSentSignalRef.current.time;
      const isNewSignalType = newSignal !== lastSentSignalRef.current.signal;

      if (isNewSignalType || timeSinceLastSend > 15 * 60 * 1000) {
        // Update ref immediately to prevent double sends
        lastSentSignalRef.current = { signal: newSignal, time: Date.now() };
        
        // Trigger alert
        setEmailSendingStatus("sending");
        triggerEmailAlert(newSignal, currentPrice, calculatedEntry, calculatedTP, calculatedSL);
      }
    }

    // Audio Alert Trigger on Signal Change
    if (newSignal !== prevSignalRef.current) {
      if (newSignal === "STRONG_LONG" || (newSignal === "LONG" && prevSignalRef.current === "NEUTRAL")) {
        playSound(true); // Bullish sound
      } else if (newSignal === "STRONG_SHORT" || (newSignal === "SHORT" && prevSignalRef.current === "NEUTRAL")) {
        playSound(false); // Bearish sound
      }
      prevSignalRef.current = newSignal;
    }
  }, [candles]);

  const getSignalDetails = () => {
    switch (signal) {
      case "STRONG_LONG":
        return {
          text: "LONG MẠNH (BUY)",
          color: "var(--long-color)",
          bgColor: "rgba(0, 255, 170, 0.08)",
          borderColor: "var(--long-color)",
          className: "signal-active-long",
          desc: "Động lượng mua rất tốt và các chỉ báo nằm ở vùng hỗ trợ mạnh. Thời điểm đẹp để cân nhắc vị thế LONG.",
        };
      case "LONG":
        return {
          text: "LONG (BUY)",
          color: "var(--long-color)",
          bgColor: "rgba(0, 255, 170, 0.03)",
          borderColor: "var(--long-border-glow)",
          className: "",
          desc: "Bắt đầu xuất hiện tín hiệu đảo chiều tăng hoặc duy trì xu hướng tăng ngắn hạn.",
        };
      case "STRONG_SHORT":
        return {
          text: "SHORT MẠNH (SELL)",
          color: "var(--short-color)",
          bgColor: "rgba(255, 51, 102, 0.08)",
          borderColor: "var(--short-color)",
          className: "signal-active-short",
          desc: "Giá chạm vùng kháng cự mạnh và động lượng quá mua cao. Thời điểm đẹp để cân nhắc vị thế SHORT.",
        };
      case "SHORT":
        return {
          text: "SHORT (SELL)",
          color: "var(--short-color)",
          bgColor: "rgba(255, 51, 102, 0.03)",
          borderColor: "var(--short-border-glow)",
          className: "",
          desc: "Bắt đầu xuất hiện lực bán xả hoặc tín hiệu cắt xuống của các chỉ báo xu hướng.",
        };
      default:
        return {
          text: "TRUNG LẬP (NEUTRAL)",
          color: "var(--text-secondary)",
          bgColor: "rgba(255, 255, 255, 0.01)",
          borderColor: "var(--border-color)",
          className: "",
          desc: "Thị trường đang đi ngang (sideway) hoặc các chỉ báo kỹ thuật xung đột nhau. Nên đứng ngoài quan sát.",
        };
    }
  };

  const signalDetails = getSignalDetails();

  // Indicator table row helpers
  const getRsiStatus = () => {
    if (rsi < 30) return { label: "Quá Bán", color: "var(--long-color)" };
    if (rsi > 70) return { label: "Quá Mua", color: "var(--short-color)" };
    return { label: "Trung Lập", color: "var(--text-secondary)" };
  };

  const getMacdStatus = () => {
    if (macd.hist > 0) return { label: "Tăng (Bullish)", color: "var(--long-color)" };
    return { label: "Giảm (Bearish)", color: "var(--short-color)" };
  };

  const getEmaStatus = () => {
    if (ema9 > ema21) return { label: "Uptrend ngắn", color: "var(--long-color)" };
    return { label: "Downtrend ngắn", color: "var(--short-color)" };
  };

  const currentPrice = candles.length > 0 ? candles[candles.length - 1].close : 0;
  const getBbStatus = () => {
    if (bb.upper === 0) return { label: "N/A", color: "var(--text-muted)" };
    if (currentPrice >= bb.upper) return { label: "Chạm Kháng Cự", color: "var(--short-color)" };
    if (currentPrice <= bb.lower) return { label: "Chạm Hỗ Trợ", color: "var(--long-color)" };
    return { label: "Trong Biên", color: "var(--text-secondary)" };
  };

  const rsiStatus = getRsiStatus();
  const macdStatus = getMacdStatus();
  const emaStatus = getEmaStatus();
  const bbStatus = getBbStatus();

  return (
    <div className="glass-panel" style={{ display: "flex", flexDirection: "column", gap: "16px", flex: 1, minWidth: "300px" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Bell size={18} style={{ color: "var(--long-color)" }} />
          <span style={{ fontWeight: 600, fontSize: "1rem" }}>Tín Hiệu Khuyến Nghị (Signal Box)</span>
        </div>
        
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          {/* Audio Toggle */}
          <button
            onClick={() => setAudioEnabled(!audioEnabled)}
            style={{
              background: "transparent",
              border: "none",
              color: audioEnabled ? "var(--long-color)" : "var(--text-muted)",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "4px",
              fontSize: "0.75rem",
            }}
            title={audioEnabled ? "Tắt âm báo" : "Bật âm báo"}
          >
            {audioEnabled ? <Bell size={16} /> : <BellOff size={16} />}
            <span>{audioEnabled ? "Âm báo On" : "Mute"}</span>
          </button>
        </div>
      </div>

      {/* Main Signal Display */}
      <div
        className={signalDetails.className}
        style={{
          background: signalDetails.bgColor,
          border: `2px solid ${signalDetails.borderColor}`,
          borderRadius: "12px",
          padding: "16px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          gap: "8px",
          transition: "all 0.3s ease",
        }}
      >
        <span style={{ fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "1px", color: "var(--text-secondary)", fontWeight: 600 }}>TÍN HIỆU HIỆN TẠI</span>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {signal.includes("LONG") ? (
            <ArrowUpCircle size={28} style={{ color: "var(--long-color)" }} />
          ) : signal.includes("SHORT") ? (
            <ArrowDownCircle size={28} style={{ color: "var(--short-color)" }} />
          ) : (
            <AlertTriangle size={28} style={{ color: "var(--text-secondary)" }} />
          )}
          <span style={{ fontSize: "1.4rem", fontWeight: 800, color: signalDetails.color }}>
            {signalDetails.text}
          </span>
        </div>
        <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)", lineHeight: "1.4", maxWidth: "260px" }}>
          {signalDetails.desc}
        </p>
      </div>

      {/* Score Meter */}
      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem" }}>
          <span style={{ color: "var(--text-secondary)" }}>Độ tin cậy tín hiệu (Score):</span>
          <span style={{ fontWeight: 600, color: score > 0 ? "var(--long-color)" : score < 0 ? "var(--short-color)" : "var(--text-secondary)" }}>
            {score > 0 ? `+${score}` : score} / +5
          </span>
        </div>
        <div style={{ height: "6px", width: "100%", background: "#1b202c", borderRadius: "3px", position: "relative" }}>
          {/* Centered marker */}
          <div style={{ position: "absolute", left: "50%", width: "2px", height: "6px", background: "rgba(255,255,255,0.2)", transform: "translateX(-50%)" }} />
          {/* Active bar */}
          <div
            style={{
              position: "absolute",
              left: score >= 0 ? "50%" : `calc(50% + ${(score / 5) * 50}%)`,
              width: `${Math.abs(score / 5) * 50}%`,
              background: score > 0 ? "var(--long-color)" : score < 0 ? "var(--short-color)" : "transparent",
              height: "100%",
              borderRadius: "3px",
              transition: "all 0.3s ease",
            }}
          />
        </div>
      </div>

      {/* Target Targets Panel */}
      {signal !== "NEUTRAL" && entryPrice !== null && takeProfit !== null && stopLoss !== null && (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px", background: "rgba(0, 191, 255, 0.03)", padding: "14px", borderRadius: "10px", border: "1px solid rgba(0, 191, 255, 0.15)" }}>
          <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#00bfff", textTransform: "uppercase", letterSpacing: "0.5px" }}>VÙNG GIAO DỊCH KHUYẾN NGHỊ</span>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px", textAlign: "center" }}>
            <div style={{ background: "rgba(255,255,255,0.02)", padding: "8px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.03)" }}>
              <span style={{ fontSize: "0.65rem", color: "var(--text-secondary)", display: "block" }}>ENTRY PRICE</span>
              <span style={{ fontSize: "0.9rem", fontWeight: 700, color: "#00bfff", fontFamily: "monospace" }}>
                ${entryPrice.toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div style={{ background: "rgba(0, 255, 170, 0.05)", padding: "8px", borderRadius: "8px", border: "1px solid rgba(0, 255, 170, 0.1)" }}>
              <span style={{ fontSize: "0.65rem", color: "var(--text-secondary)", display: "block" }}>TAKE PROFIT (TP)</span>
              <span style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--long-color)", fontFamily: "monospace" }}>
                ${takeProfit.toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div style={{ background: "rgba(255, 51, 102, 0.05)", padding: "8px", borderRadius: "8px", border: "1px solid rgba(255, 51, 102, 0.1)" }}>
              <span style={{ fontSize: "0.65rem", color: "var(--text-secondary)", display: "block" }}>STOP LOSS (SL)</span>
              <span style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--short-color)", fontFamily: "monospace" }}>
                ${stopLoss.toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Email Status Indicator */}
      {(emailSendingStatus !== "idle" || lastEmailSentTime) && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.7rem", color: "var(--text-muted)", padding: "6px 4px", borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
          <span>Email Cảnh Báo:</span>
          <span style={{ color: emailSendingStatus === "sending" ? "#ffaa00" : emailSendingStatus === "sent" ? "var(--long-color)" : emailSendingStatus === "error" ? "var(--short-color)" : "var(--text-muted)", fontWeight: 500 }}>
            {emailSendingStatus === "sending" && "Đang gửi email..."}
            {emailSendingStatus === "sent" && `Đã gửi lúc ${lastEmailSentTime?.toLocaleTimeString("vi-VN")}`}
            {emailSendingStatus === "error" && "Gửi lỗi, thử lại sau"}
          </span>
        </div>
      )}

      {/* Indicators Summary Table */}
      <div style={{ display: "flex", flexDirection: "column", gap: "8px", background: "rgba(255,255,255,0.01)", padding: "10px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.02)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "0.75rem", color: "var(--text-secondary)", marginBottom: "4px" }}>
          <Info size={12} />
          <span>Thông số chỉ báo ({timeframe} timeframe):</span>
        </div>
        
        {/* Row: RSI */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.8rem", padding: "4px 0", borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
          <span style={{ color: "var(--text-secondary)" }}>RSI (14)</span>
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <span style={{ fontWeight: 600 }}>{rsi.toFixed(1)}</span>
            <span style={{ fontSize: "0.7rem", color: rsiStatus.color }}>({rsiStatus.label})</span>
          </div>
        </div>

        {/* Row: Bollinger Bands */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.8rem", padding: "4px 0", borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
          <span style={{ color: "var(--text-secondary)" }}>Bollinger Bands</span>
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <span style={{ fontWeight: 500, fontSize: "0.75rem", color: "var(--text-muted)", fontFamily: "monospace" }}>
              ${bb.lower.toFixed(0)} - ${bb.upper.toFixed(0)}
            </span>
            <span style={{ fontSize: "0.7rem", color: bbStatus.color }}>({bbStatus.label})</span>
          </div>
        </div>

        {/* Row: EMA 9 / EMA 21 */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.8rem", padding: "4px 0", borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
          <span style={{ color: "var(--text-secondary)" }}>EMA Cross (9/21)</span>
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <span style={{ fontWeight: 500, fontSize: "0.75rem", color: "var(--text-muted)", fontFamily: "monospace" }}>
              {ema9 > ema21 ? "EMA9 > EMA21" : "EMA9 < EMA21"}
            </span>
            <span style={{ fontSize: "0.7rem", color: emaStatus.color }}>({emaStatus.label})</span>
          </div>
        </div>

        {/* Row: MACD */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.8rem", padding: "4px 0" }}>
          <span style={{ color: "var(--text-secondary)" }}>MACD (12, 26, 9)</span>
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <span style={{ fontWeight: 500, fontSize: "0.75rem", color: "var(--text-muted)", fontFamily: "monospace" }}>
              Hist: {macd.hist.toFixed(2)}
            </span>
            <span style={{ fontSize: "0.7rem", color: macdStatus.color }}>({macdStatus.label})</span>
          </div>
        </div>
      </div>
    </div>
  );
}
