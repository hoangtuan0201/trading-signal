import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    console.log("Received body in /api/alert:", body);
    const { signal, price, entry, tp, sl } = body;

    if (signal === undefined || price === undefined || entry === undefined || tp === undefined || sl === undefined) {
      console.warn("Validation failed for alert route. Missing fields in:", body);
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;

    if (!emailUser || !emailPass) {
      return NextResponse.json({ error: "Email configuration missing on server" }, { status: 500 });
    }

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: emailUser,
        pass: emailPass,
      },
    });

    const isLong = signal.includes("LONG");
    const signalColor = isLong ? "#00ffaa" : "#ff3366";
    const signalText = isLong ? "📈 LONG SIGNAL ALERT" : "📉 SHORT SIGNAL ALERT";

    const mailOptions = {
      from: `"Antigravity Crypto Engine" <${emailUser}>`,
      to: emailUser, // Send alert to self
      subject: `[Antigravity Alert] ${signal} at $${price.toLocaleString("en-US")}`,
      html: `
        <div style="background-color: #0d0f14; color: #ffffff; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 24px; border-radius: 12px; max-width: 600px; margin: 0 auto; border: 1px solid #1a202c;">
          <div style="text-align: center; border-bottom: 2px solid ${signalColor}; padding-bottom: 16px; margin-bottom: 24px;">
            <h1 style="color: ${signalColor}; margin: 0; font-size: 24px; letter-spacing: 0.5px;">${signalText}</h1>
            <p style="color: #a0aec0; margin: 8px 0 0 0; font-size: 14px;">Hệ Thống Phân Tích Điểm Vào Lệnh BTC/USDT Live</p>
          </div>
          
          <div style="background-color: rgba(255,255,255,0.03); padding: 20px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.05); margin-bottom: 24px;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 8px 0; color: #a0aec0; font-size: 15px;">Tín hiệu chính:</td>
                <td style="padding: 8px 0; text-align: right; color: ${signalColor}; font-weight: bold; font-size: 16px;">${signal}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #a0aec0; font-size: 15px;">Giá thị trường hiện tại:</td>
                <td style="padding: 8px 0; text-align: right; color: #ffffff; font-weight: bold; font-size: 16px;">$${price.toLocaleString("en-US", { minimumFractionDigits: 2 })}</td>
              </tr>
              <tr style="border-top: 1px solid rgba(255,255,255,0.05);">
                <td style="padding: 12px 0 8px 0; color: #00bfff; font-weight: bold; font-size: 15px;">👉 Entry Price:</td>
                <td style="padding: 12px 0 8px 0; text-align: right; color: #00bfff; font-weight: bold; font-size: 16px;">$${entry.toLocaleString("en-US", { minimumFractionDigits: 2 })}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #00ffaa; font-weight: bold; font-size: 15px;">🟢 Take Profit (TP):</td>
                <td style="padding: 8px 0; text-align: right; color: #00ffaa; font-weight: bold; font-size: 16px;">$${tp.toLocaleString("en-US", { minimumFractionDigits: 2 })}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #ff3366; font-weight: bold; font-size: 15px;">🔴 Stop Loss (SL):</td>
                <td style="padding: 8px 0; text-align: right; color: #ff3366; font-weight: bold; font-size: 16px;">$${sl.toLocaleString("en-US", { minimumFractionDigits: 2 })}</td>
              </tr>
            </table>
          </div>

          <div style="text-align: center; color: #718096; font-size: 12px; margin-top: 24px; border-top: 1px solid #1a202c; padding-top: 16px;">
            <p style="margin: 0;">Cảnh báo được gửi tự động bởi Antigravity Crypto Engine.</p>
            <p style="margin: 4px 0 0 0;">Thời gian gửi: ${new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })} (Giờ Việt Nam)</p>
          </div>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    return NextResponse.json({ success: true, message: "Alert email sent successfully" });
  } catch (error: any) {
    console.error("Error in email alert route:", error);
    return NextResponse.json({ error: error.message || "Failed to send email" }, { status: 500 });
  }
}
