import { Injectable, inject, signal } from '@angular/core';
import { SystemSettingsService } from './system-settings.service';

declare global {
  interface Window {
    Tawk_API?: any;
    Tawk_LoadStart?: any;
    $crisp?: any;
    CRISP_WEBSITE_ID?: string;
    tidioChatApi?: any;
  }
}

@Injectable({
  providedIn: 'root'
})
export class LiveChatService {
  private systemSettings = inject(SystemSettingsService);

  isScriptLoaded = signal<boolean>(false);
  activeProvider = signal<string>('TAWK_TO');

  /**
   * Initializes third-party livechat inside the authenticated user dashboard.
   */
  initDashboardLiveChat(userName?: string, userEmail?: string): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    // Check if script is already injected
    if (document.getElementById('otb-thirdparty-livechat')) {
      this.isScriptLoaded.set(true);
      if (userName && userEmail && window.Tawk_API && typeof window.Tawk_API.setAttributes === 'function') {
        window.Tawk_API.setAttributes({ name: userName, email: userEmail }, () => {});
      }
      return;
    }

    const enabled = this.systemSettings.livechatEnabled();
    if (!enabled) return;

    const provider = this.systemSettings.livechatProvider() || 'TAWK_TO';
    // User's verified Tawk.to ID: 6adfca7d13dd5f34744951c9/1k5t2tvp5
    const widgetId = (this.systemSettings.livechatWidgetId() || '6adfca7d13dd5f34744951c9/1k5t2tvp5').trim();
    const customScript = this.systemSettings.livechatCustomScript();

    this.activeProvider.set(provider);

    try {
      if (provider === 'TAWK_TO' && widgetId) {
        // Tawk.to integration with direct DOM insertion matching official snippet
        window.Tawk_API = window.Tawk_API || {};
        window.Tawk_LoadStart = new Date();

        if (userName || userEmail) {
          window.Tawk_API.visitor = {
            name: userName || 'Valued Client',
            email: userEmail || ''
          };
        }

        const s1 = document.createElement('script');
        s1.id = 'otb-thirdparty-livechat';
        s1.async = true;
        const cleanId = widgetId.trim();
        s1.src = cleanId.startsWith('http') ? cleanId : `https://embed.tawk.to/${cleanId}`;
        s1.charset = 'UTF-8';
        s1.setAttribute('crossorigin', '*');
        s1.onload = () => {
          this.isScriptLoaded.set(true);
          if (userName && userEmail && window.Tawk_API && typeof window.Tawk_API.setAttributes === 'function') {
            window.Tawk_API.setAttributes({ name: userName, email: userEmail }, () => {});
          }
        };

        const s0 = document.getElementsByTagName('script')[0];
        if (s0 && s0.parentNode) {
          s0.parentNode.insertBefore(s1, s0);
        } else {
          document.body.appendChild(s1);
        }
      } else if (provider === 'CRISP' && widgetId) {
        // Crisp direct integration
        window.$crisp = [];
        window.CRISP_WEBSITE_ID = widgetId.trim();
        const s = document.createElement('script');
        s.id = 'otb-thirdparty-livechat';
        s.src = 'https://client.crisp.chat/l.js';
        s.async = true;
        s.onload = () => this.isScriptLoaded.set(true);
        document.head.appendChild(s);
      } else if (provider === 'TIDIO' && widgetId) {
        // Tidio direct integration
        const s = document.createElement('script');
        s.id = 'otb-thirdparty-livechat';
        s.src = `//code.tidio.co/${widgetId.trim()}.js`;
        s.async = true;
        s.onload = () => this.isScriptLoaded.set(true);
        document.body.appendChild(s);
      } else if (provider === 'CUSTOM' && customScript) {
        // Safe custom third-party embed: only allow external HTTPS script URLs (blocks inline stored XSS)
        const marker = document.createElement('div');
        marker.id = 'otb-thirdparty-livechat';
        marker.style.display = 'none';
        document.body.appendChild(marker);

        const parser = new DOMParser();
        const parsed = parser.parseFromString(customScript, 'text/html');
        const scriptTags = parsed.getElementsByTagName('script');
        for (let i = 0; i < scriptTags.length; i++) {
          const src = scriptTags[i].getAttribute('src')?.trim();
          if (src && /^https:\/\//i.test(src)) {
            const execScript = document.createElement('script');
            execScript.src = src;
            execScript.async = true;
            document.body.appendChild(execScript);
          }
        }
        this.isScriptLoaded.set(true);
      }
    } catch (err) {
      console.warn('LiveChat initialization note:', err);
    }
  }

  /**
   * Programmatically open or maximize the active third-party livechat widget
   */
  openLiveChat(): boolean {
    try {
      if (window.Tawk_API && typeof window.Tawk_API.maximize === 'function') {
        window.Tawk_API.maximize();
        return true;
      }
      if (window.$crisp && typeof window.$crisp.push === 'function') {
        window.$crisp.push(['do', 'chat:open']);
        return true;
      }
      if (window.tidioChatApi && typeof window.tidioChatApi.open === 'function') {
        window.tidioChatApi.open();
        return true;
      }
    } catch {
      // Fallback
    }
    return false;
  }
}
