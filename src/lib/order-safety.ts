const sensitiveOrderContent =
  /\b(passwords?|passcodes?|credentials?|login details|login information|recovery codes?|backup codes?|one[- ]time codes?|one[- ]time passwords?|otps?|2fa codes?|api keys?|access tokens?|refresh tokens?|session cookies?)\b/i;

export function containsSensitiveOrderContent(value: string): boolean {
  return sensitiveOrderContent.test(value);
}

export function isSandboxInstantDelivery(value: string): boolean {
  return /^Instant delivery token: .+ \(sandbox preview\b/i.test(value);
}

export const sensitiveOrderContentMessage =
  "Do not send account passwords, recovery or verification codes, API keys, or login details in an order.";
