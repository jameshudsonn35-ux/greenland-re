export function normalizeTopupPhone(input: string, phoneCode: string): string {
  const cleaned = input.trim().replace(/[\s().-]/g, "");
  const digits = cleaned.replace(/\D/g, "");
  const dialCode = phoneCode.replace(/\D/g, "");
  if (!dialCode) throw new Error("This country is missing a calling code.");

  let internationalDigits: string;
  if (cleaned.startsWith("+")) {
    internationalDigits = digits;
    if (!internationalDigits.startsWith(dialCode)) {
      throw new Error("Enter a phone number that matches the selected country.");
    }
  } else {
    if (!/^\d{4,14}$/.test(digits)) {
      throw new Error("Enter a valid phone number without the country calling code.");
    }
    if (digits.startsWith(dialCode)) {
      throw new Error("Enter the national number only; the country calling code is already selected.");
    }
    internationalDigits = `${dialCode}${digits.replace(/^0+/, "")}`;
  }

  if (!/^[1-9]\d{6,14}$/.test(internationalDigits)) {
    throw new Error("Enter a valid international phone number.");
  }
  return `+${internationalDigits}`;
}

export function maskTopupPhone(phone: string): string {
  return `*** ${phone.slice(-4)}`;
}
