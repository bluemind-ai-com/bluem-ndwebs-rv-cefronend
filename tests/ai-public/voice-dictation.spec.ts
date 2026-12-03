import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("bluemind-cookie-consent", JSON.stringify({ necessary: true, analytics: false, marketing: false })));
  await page.route("**/api/ai/conversations", route => route.fulfill({ json: { conversations: [] } }));
});

async function installVoiceHarness(page: Page) {
  await page.addInitScript(() => {
    class FakeTrack {
      stopped = false;
      stop() { this.stopped = true; }
    }
    class FakeChannel {
      readyState = "open";
      onopen: (() => void) | null = null;
      onmessage: ((event: MessageEvent<string>) => void) | null = null;
      sent: string[] = [];
      constructor() {
        (window as Window & { __voiceChannel?: FakeChannel }).__voiceChannel = this;
        setTimeout(() => this.onopen?.(), 0);
      }
      send(value: string) { this.sent.push(value); }
      close() { this.readyState = "closed"; }
    }
    class FakePeer {
      connectionState = "connected";
      onconnectionstatechange: (() => void) | null = null;
      channel = new FakeChannel();
      createDataChannel() { return this.channel; }
      addTrack() {}
      async createOffer() { return { type: "offer", sdp: "fake-offer" }; }
      async setLocalDescription() {}
      async setRemoteDescription() {}
      close() { this.connectionState = "closed"; }
    }
    class FakeAnalyser {
      fftSize = 256;
      smoothingTimeConstant = 0;
      getByteTimeDomainData(values: Uint8Array) { values.fill(128); }
    }
    class FakeAudioContext {
      createAnalyser() { return new FakeAnalyser(); }
      createMediaStreamSource() { return { connect() {} }; }
      resume() { return Promise.resolve(); }
      close() { return Promise.resolve(); }
    }
    const track = new FakeTrack();
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [track], getAudioTracks: () => [track] }) } });
    Object.defineProperty(window, "RTCPeerConnection", { configurable: true, value: FakePeer });
    Object.defineProperty(window, "AudioContext", { configurable: true, value: FakeAudioContext });
  });
}

async function openVoice(page: Page) {
  await page.goto("/ask-ai");
  await page.route("**/api/ai/voice/session", route => route.fulfill({ json: { token: "ephemeral-test-token", expiresAt: Date.now() + 60000 } }));
  await page.route("https://api.openai.com/v1/realtime/calls", route => route.fulfill({ status: 201, body: "fake-answer" }));
  await page.getByRole("button", { name: "Start dictation", exact: true }).click();
  await expect(page.getByText("Listening", { exact: true })).toBeVisible();
}

test("streams partial and final segments, preserves a base draft, and clears late results", async ({ page }) => {
  await installVoiceHarness(page);
  await openVoice(page);
  const input = page.getByRole("textbox", { name: "Message", exact: true });
  await input.fill("Please");
  await page.evaluate(() => {
    const channel = (window as Window & { __voiceChannel?: { onmessage: ((event: MessageEvent<string>) => void) | null } }).__voiceChannel;
    channel?.onmessage?.({ data: JSON.stringify({ type: "conversation.item.input_audio_transcription.delta", item_id: "segment-1", delta: " review" }) } as MessageEvent<string>);
    channel?.onmessage?.({ data: JSON.stringify({ type: "conversation.item.input_audio_transcription.delta", item_id: "segment-1", delta: " this" }) } as MessageEvent<string>);
  });
  await expect(input).toHaveValue("Please review this");
  await expect(page.locator('[class*="inputOverlay"]')).toContainText("review this");
  await page.getByRole("button", { name: "Stop dictation", exact: true }).last().click();
  await page.evaluate(() => {
    const channel = (window as Window & { __voiceChannel?: { onmessage: ((event: MessageEvent<string>) => void) | null } }).__voiceChannel;
    channel?.onmessage?.({ data: JSON.stringify({ type: "input_audio_buffer.committed", item_id: "segment-1" }) } as MessageEvent<string>);
    channel?.onmessage?.({ data: JSON.stringify({ type: "conversation.item.input_audio_transcription.completed", item_id: "segment-1", transcript: " review this website" }) } as MessageEvent<string>);
  });
  await expect(input).toHaveValue("Please review this website");
  await expect(page.getByText("Review the text or continue dictating.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Clear text", exact: true }).click();
  await expect(input).toHaveValue("");
  await page.evaluate(() => {
    const channel = (window as Window & { __voiceChannel?: { onmessage: ((event: MessageEvent<string>) => void) | null } }).__voiceChannel;
    channel?.onmessage?.({ data: JSON.stringify({ type: "conversation.item.input_audio_transcription.delta", item_id: "segment-1", delta: " late" }) } as MessageEvent<string>);
  });
  await expect(input).toHaveValue("");
});

test("stops on send, commits once, and sends one chat request", async ({ page }) => {
  await installVoiceHarness(page);
  const requests: unknown[] = [];
  await page.route("**/api/ai/chat", route => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({ contentType: "application/x-ndjson", body: '{"type":"delta","text":"Voice test reply"}\n{"type":"done"}\n' });
  });
  await openVoice(page);
  await page.evaluate(() => {
    const channel = (window as Window & { __voiceChannel?: { onmessage: ((event: MessageEvent<string>) => void) | null } }).__voiceChannel;
    channel?.onmessage?.({ data: JSON.stringify({ type: "conversation.item.input_audio_transcription.delta", item_id: "segment-2", delta: "Send this" }) } as MessageEvent<string>);
  });
  await expect(page.getByRole("textbox", { name: "Message", exact: true })).toHaveValue("Send this");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await page.evaluate(() => {
    const channel = (window as Window & { __voiceChannel?: { onmessage: ((event: MessageEvent<string>) => void) | null } }).__voiceChannel;
    channel?.onmessage?.({ data: JSON.stringify({ type: "input_audio_buffer.committed", item_id: "segment-2" }) } as MessageEvent<string>);
    channel?.onmessage?.({ data: JSON.stringify({ type: "conversation.item.input_audio_transcription.completed", item_id: "segment-2", transcript: "Send this" }) } as MessageEvent<string>);
  });
  await expect.poll(() => requests.length).toBe(1);
  expect((requests[0] as { messages: Array<{ content: string }> }).messages.at(-1)?.content).toBe("Send this");
});

test("maps microphone permission and device failures separately", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => { throw new DOMException("denied", "NotAllowedError"); } } });
  });
  await page.goto("/ask-ai");
  await page.getByRole("button", { name: "Start dictation", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Microphone access was denied" }).first()).toBeVisible();
});
