export interface NumberCountryPolicy {
  isActive: boolean;
  riskLevel: string;
}

export function canUseNumberCountry(country: NumberCountryPolicy | undefined): boolean {
  return country?.isActive === true && country.riskLevel !== "blocked";
}
