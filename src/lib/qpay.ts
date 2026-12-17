import "server-only";

// QPay (https://qpay.mn) is the QR payment gateway used by Mongolian banks.
// Merchant API v2, documented at https://merchant.qpay.mn - credentials
// (QPAY_USERNAME/QPAY_PASSWORD/QPAY_INVOICE_CODE) come from QPay's merchant
// onboarding, not from this codebase. Until those are set, every call here
// throws QpayConfigError, which callers turn into a user-facing "top-ups
// aren't available yet" message rather than a crash.

export class QpayConfigError extends Error {}
export class QpayApiError extends Error {}

type QpayConfig = {
  baseUrl: string;
  username: string;
  password: string;
  invoiceCode: string;
};

function getConfig(): QpayConfig {
  const baseUrl = process.env.QPAY_BASE_URL;
  const username = process.env.QPAY_USERNAME;
  const password = process.env.QPAY_PASSWORD;
  const invoiceCode = process.env.QPAY_INVOICE_CODE;

  if (!baseUrl || !username || !password || !invoiceCode) {
    throw new QpayConfigError("QPay is not configured (QPAY_BASE_URL/QPAY_USERNAME/QPAY_PASSWORD/QPAY_INVOICE_CODE)");
  }
  return { baseUrl: baseUrl.replace(/\/$/, ""), username, password, invoiceCode };
}

type TokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token: string;
  refresh_expires_in: number;
};

// Cached in module scope - fine for this single-instance Fly app, and spares
// every request its own /v2/auth/token round trip. Not persisted anywhere,
// so a restart just re-authenticates once on the next call.
let cachedToken: { accessToken: string; expiresAt: number } | null = null;

async function fetchJson<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new QpayApiError(`QPay request to ${url} failed: ${res.status} ${body}`);
  }
  return res.json() as Promise<T>;
}

async function getAccessToken(config: QpayConfig): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.accessToken;
  }

  const basic = Buffer.from(`${config.username}:${config.password}`).toString("base64");
  const data = await fetchJson<TokenResponse>(`${config.baseUrl}/v2/auth/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/json" },
  });

  // Refreshed 30s early so a request started just before expiry doesn't
  // get a token that expires mid-flight.
  cachedToken = {
    accessToken: data.access_token,
    expiresAt: Date.now() + Math.max(data.expires_in - 30, 0) * 1000,
  };
  return cachedToken.accessToken;
}

async function authedFetch<T>(path: string, init: RequestInit): Promise<T> {
  const config = getConfig();
  const token = await getAccessToken(config);
  try {
    return await fetchJson<T>(`${config.baseUrl}${path}`, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${token}` },
    });
  } catch (err) {
    // Token may have just expired server-side (TTL is short, ~10 minutes) -
    // force one re-authentication and retry once before giving up.
    if (err instanceof QpayApiError && err.message.includes(" 401 ")) {
      cachedToken = null;
      const freshToken = await getAccessToken(config);
      return fetchJson<T>(`${config.baseUrl}${path}`, {
        ...init,
        headers: { ...init.headers, Authorization: `Bearer ${freshToken}` },
      });
    }
    throw err;
  }
}

export type CreateInvoiceResult = {
  invoiceId: string;
  qrText: string;
  qrImage: string;
  shortUrl: string;
  bankUrls: { name: string; logo: string; link: string }[];
};

export async function createInvoice(params: {
  senderInvoiceNo: string;
  amount: number;
  description: string;
  callbackUrl: string;
}): Promise<CreateInvoiceResult> {
  const config = getConfig();

  type CreateInvoiceResponse = {
    invoice_id: string;
    qr_text: string;
    qr_image: string;
    qPay_shortUrl: string;
    urls?: { name: string; logo: string; link: string }[];
  };

  const data = await authedFetch<CreateInvoiceResponse>("/v2/invoice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      invoice_code: config.invoiceCode,
      sender_invoice_no: params.senderInvoiceNo,
      invoice_receiver_code: "terminal",
      invoice_description: params.description,
      amount: params.amount,
      callback_url: params.callbackUrl,
    }),
  });

  return {
    invoiceId: data.invoice_id,
    qrText: data.qr_text,
    qrImage: data.qr_image,
    shortUrl: data.qPay_shortUrl,
    bankUrls: data.urls ?? [],
  };
}

/**
 * True only if QPay reports at least one PAID payment against this invoice.
 * Per QPay's own guidance, a callback is just a prompt to call this - never
 * credit a wallet from the callback body alone.
 */
export async function isInvoicePaid(invoiceId: string): Promise<boolean> {
  type PaymentCheckResponse = {
    count: number;
    rows: { payment_status: string }[];
  };

  const data = await authedFetch<PaymentCheckResponse>("/v2/payment/check", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ object_type: "INVOICE", object_id: invoiceId }),
  });

  return data.count > 0 && data.rows.some((row) => row.payment_status === "PAID");
}
