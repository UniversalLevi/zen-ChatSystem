import nodemailer from 'nodemailer';
import { config } from '../config';
import { log } from '../utils/logger';

interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  auth: {
    user: string;
    pass: string;
  };
}

export class EmailService {
  private static transporter: nodemailer.Transporter | null = null;

  private static getTransporter(): nodemailer.Transporter {
    if (this.transporter) {
      return this.transporter;
    }

    const emailConfig: EmailConfig = {
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER || '',
        pass: process.env.SMTP_PASS || '',
      },
    };

    this.transporter = nodemailer.createTransport(emailConfig);

    return this.transporter;
  }

  static async sendAdminDMNotification(
    to: string,
    senderInfo: {
      displayName: string;
      username?: string;
      role: string;
    },
    preview: string,
    roomType: string = 'Direct Message'
  ): Promise<void> {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      log.warn('SMTP not configured, skipping email notification', { to, type: 'admin_dm' });
      return;
    }

    const transporter = this.getTransporter();
    const from = process.env.SMTP_FROM || process.env.SMTP_USER;
    const senderDisplay = senderInfo.username 
      ? `${senderInfo.displayName} (@${senderInfo.username})` 
      : senderInfo.displayName;

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #d97706 0%, #b45309 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
            .content { background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px; }
            .info-box { background: white; padding: 15px; border-left: 4px solid #d97706; margin: 20px 0; border-radius: 4px; }
            .message-preview { background: white; padding: 15px; border-left: 4px solid #d97706; margin: 20px 0; border-radius: 4px; }
            .button { display: inline-block; padding: 12px 24px; background: #d97706; color: white; text-decoration: none; border-radius: 6px; margin-top: 20px; }
            .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 12px; }
            .badge { display: inline-block; padding: 4px 8px; background: #d97706; color: white; border-radius: 4px; font-size: 11px; font-weight: bold; margin-left: 8px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>New Direct Message from Admin</h1>
            </div>
            <div class="content">
              <p>Hello,</p>
              <p>You have received a new direct message in a <strong>${roomType}</strong> conversation.</p>
              
              <div class="info-box">
                <p style="margin: 0 0 8px 0;"><strong>From:</strong> ${senderDisplay} <span class="badge">ADMIN</span></p>
                <p style="margin: 0 0 8px 0;"><strong>Message Type:</strong> Direct Message (Admin to User)</p>
                <p style="margin: 0;"><strong>Room Type:</strong> ${roomType}</p>
              </div>

              <div class="message-preview">
                <p style="margin: 0; font-weight: bold; margin-bottom: 8px;">Message Preview:</p>
                <p style="margin: 0; font-style: italic;">"${preview}"</p>
              </div>
              
              <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/dm" class="button">View Message</a>
              <p style="margin-top: 30px; color: #6b7280; font-size: 14px;">
                This is an automated notification. Please do not reply to this email.
              </p>
            </div>
            <div class="footer">
              <p>© ${new Date().getFullYear()} ZEN Chat System. All rights reserved.</p>
            </div>
          </div>
        </body>
      </html>
    `;

    try {
      await transporter.sendMail({
        from: `"ZEN Chat System" <${from}>`,
        to,
        subject: `New Direct Message from ${senderInfo.displayName} (Admin)`,
        html,
      });
      log.email('sent', to, {
        type: 'admin_dm',
        senderName: senderInfo.displayName,
        senderRole: senderInfo.role,
        roomType,
      });
    } catch (error) {
      log.error('Failed to send admin DM notification email', error, { to, senderInfo });
      throw error;
    }
  }

  static async sendMentorSessionNotification(
    to: string,
    senderInfo: {
      displayName: string;
      username?: string;
      role: string;
    },
    sessionDetails: {
      sessionId: string;
      messagePreview?: string;
    }
  ): Promise<void> {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      log.warn('SMTP not configured, skipping email notification', { to, type: 'mentorship' });
      return;
    }

    const transporter = this.getTransporter();
    const from = process.env.SMTP_FROM || process.env.SMTP_USER;
    const senderDisplay = senderInfo.username 
      ? `${senderInfo.displayName} (@${senderInfo.username})` 
      : senderInfo.displayName;
    const roleBadge = senderInfo.role === 'ADMIN' ? '<span class="badge">ADMIN</span>' : '';

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #d97706 0%, #b45309 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
            .content { background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px; }
            .info-box { background: white; padding: 15px; border-left: 4px solid #d97706; margin: 20px 0; border-radius: 4px; }
            .message-preview { background: white; padding: 15px; border-left: 4px solid #d97706; margin: 20px 0; border-radius: 4px; }
            .button { display: inline-block; padding: 12px 24px; background: #d97706; color: white; text-decoration: none; border-radius: 6px; margin-top: 20px; }
            .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 12px; }
            .badge { display: inline-block; padding: 4px 8px; background: #d97706; color: white; border-radius: 4px; font-size: 11px; font-weight: bold; margin-left: 8px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>New Message in Mentorship Session</h1>
            </div>
            <div class="content">
              <p>Hello,</p>
              <p>You have received a new message in your <strong>Mentorship Session</strong>.</p>
              
              <div class="info-box">
                <p style="margin: 0 0 8px 0;"><strong>From:</strong> ${senderDisplay} ${roleBadge}</p>
                <p style="margin: 0 0 8px 0;"><strong>Message Type:</strong> Mentorship Session Message</p>
                <p style="margin: 0;"><strong>Room Type:</strong> Mentorship Session</p>
              </div>

              ${sessionDetails.messagePreview ? `
                <div class="message-preview">
                  <p style="margin: 0; font-weight: bold; margin-bottom: 8px;">Message Preview:</p>
                  <p style="margin: 0; font-style: italic;">"${sessionDetails.messagePreview}"</p>
                </div>
              ` : ''}
              
              <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/chat" class="button">View Session</a>
              <p style="margin-top: 30px; color: #6b7280; font-size: 14px;">
                This is an automated notification. Please do not reply to this email.
              </p>
            </div>
            <div class="footer">
              <p>© ${new Date().getFullYear()} ZEN Chat System. All rights reserved.</p>
            </div>
          </div>
        </body>
      </html>
    `;

    try {
      await transporter.sendMail({
        from: `"ZEN Chat System" <${from}>`,
        to,
        subject: `New message in mentorship session from ${senderInfo.displayName}`,
        html,
      });
      log.email('sent', to, {
        type: 'mentorship',
        senderName: senderInfo.displayName,
        sessionId: sessionDetails.sessionId,
      });
    } catch (error) {
      log.error('Failed to send mentorship notification email', error, { to, sessionDetails });
      throw error;
    }
  }

  static async sendUserDMNotification(
    to: string,
    senderInfo: {
      displayName: string;
      username?: string;
      role: string;
    },
    preview: string,
    roomType: string = 'Direct Message'
  ): Promise<void> {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      log.warn('SMTP not configured, skipping email notification', { to, type: 'user_dm' });
      return;
    }

    const transporter = this.getTransporter();
    const from = process.env.SMTP_FROM || process.env.SMTP_USER;
    const senderDisplay = senderInfo.username 
      ? `${senderInfo.displayName} (@${senderInfo.username})` 
      : senderInfo.displayName;

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #d97706 0%, #b45309 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
            .content { background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px; }
            .info-box { background: white; padding: 15px; border-left: 4px solid #d97706; margin: 20px 0; border-radius: 4px; }
            .message-preview { background: white; padding: 15px; border-left: 4px solid #d97706; margin: 20px 0; border-radius: 4px; }
            .button { display: inline-block; padding: 12px 24px; background: #d97706; color: white; text-decoration: none; border-radius: 6px; margin-top: 20px; }
            .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>New Direct Message</h1>
            </div>
            <div class="content">
              <p>Hello,</p>
              <p>You have received a new direct message in a <strong>${roomType}</strong> conversation.</p>
              
              <div class="info-box">
                <p style="margin: 0 0 8px 0;"><strong>From:</strong> ${senderDisplay}</p>
                <p style="margin: 0 0 8px 0;"><strong>Message Type:</strong> Direct Message (User to User)</p>
                <p style="margin: 0;"><strong>Room Type:</strong> ${roomType}</p>
              </div>

              <div class="message-preview">
                <p style="margin: 0; font-weight: bold; margin-bottom: 8px;">Message Preview:</p>
                <p style="margin: 0; font-style: italic;">"${preview}"</p>
              </div>
              
              <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/dm" class="button">View Message</a>
              <p style="margin-top: 30px; color: #6b7280; font-size: 14px;">
                This is an automated notification. Please do not reply to this email.
              </p>
            </div>
            <div class="footer">
              <p>© ${new Date().getFullYear()} ZEN Chat System. All rights reserved.</p>
            </div>
          </div>
        </body>
      </html>
    `;

    try {
      await transporter.sendMail({
        from: `"ZEN Chat System" <${from}>`,
        to,
        subject: `New direct message from ${senderInfo.displayName}`,
        html,
      });
      log.email('sent', to, {
        type: 'user_dm',
        senderName: senderInfo.displayName,
        roomType,
      });
    } catch (error) {
      log.error('Failed to send user DM notification email', error, { to, senderInfo });
      throw error;
    }
  }
}

