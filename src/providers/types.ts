export interface MfApiScheme {
  schemeCode: string;
  schemeName: string;
}

export interface MfApiNavRecord {
  date: string;
  nav: string;
}

export interface MfApiSchemeDetails {
  meta: {
    scheme_type: string;
    scheme_category: string;
    scheme_code: string;
    scheme_name: string;
  };
  data: MfApiNavRecord[];
}

export interface MfApiSearchResult {
  schemes: MfApiScheme[];
}

export interface MfApiLatestNav {
  scheme_name: string;
  nav: string;
  date: string;
}

export interface ProviderSource {
  provider: string;
  endpoint: string;
  retrievedAt: string;
}

export interface FundProvider {
  searchSchemes(query: string, limit?: number): Promise<MfApiScheme[]>;
  listSchemes(page?: number, limit?: number): Promise<{ schemes: MfApiScheme[]; total: number }>;
  getSchemeDetails(schemeCode: string): Promise<MfApiSchemeDetails>;
  getLatestNav(schemeCode: string): Promise<MfApiLatestNav>;
  getNavHistory(schemeCode: string, fromDate?: string, toDate?: string): Promise<MfApiNavRecord[]>;
}