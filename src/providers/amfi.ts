import type { 
  FundProvider, 
  MfApiScheme, 
  MfApiSchemeDetails, 
  MfApiLatestNav, 
  MfApiNavRecord 
} from './types.js';

// Placeholder for AMFI provider - to be implemented as fallback
export class AmfiProvider implements FundProvider {
  async searchSchemes(query: string, limit?: number): Promise<MfApiScheme[]> {
    throw new Error('AMFI provider not yet implemented');
  }

  async listSchemes(page?: number, limit?: number): Promise<{ schemes: MfApiScheme[]; total: number }> {
    throw new Error('AMFI provider not yet implemented');
  }

  async getSchemeDetails(schemeCode: string): Promise<MfApiSchemeDetails> {
    throw new Error('AMFI provider not yet implemented');
  }

  async getLatestNav(schemeCode: string): Promise<MfApiLatestNav> {
    throw new Error('AMFI provider not yet implemented');
  }

  async getNavHistory(schemeCode: string, fromDate?: string, toDate?: string): Promise<MfApiNavRecord[]> {
    throw new Error('AMFI provider not yet implemented');
  }
}

export const amfiProvider = new AmfiProvider();