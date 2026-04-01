import type { 
  FundProvider, 
  MfApiScheme, 
  MfApiSchemeDetails, 
  MfApiLatestNav, 
  MfApiNavRecord 
} from './types.js';

// Placeholder for AMFI provider - to be implemented as fallback
export class AmfiProvider implements FundProvider {
  async searchSchemes(_query: string, _limit?: number): Promise<MfApiScheme[]> {
    throw new Error('AMFI provider not yet implemented');
  }

  async listSchemes(_page?: number, _limit?: number): Promise<{ schemes: MfApiScheme[]; total: number }> {
    throw new Error('AMFI provider not yet implemented');
  }

  async getSchemeDetails(_schemeCode: string): Promise<MfApiSchemeDetails> {
    throw new Error('AMFI provider not yet implemented');
  }

  async getLatestNav(_schemeCode: string): Promise<MfApiLatestNav> {
    throw new Error('AMFI provider not yet implemented');
  }

  async getNavHistory(_schemeCode: string, _fromDate?: string, _toDate?: string): Promise<MfApiNavRecord[]> {
    throw new Error('AMFI provider not yet implemented');
  }
}

export const amfiProvider = new AmfiProvider();