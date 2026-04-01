import { mutualFundService } from './src/services/mutualFundService.js';
import { indicatorService } from './src/services/indicatorService.js';
import { screeningService } from './src/services/screeningService.js';

async function verifyServices() {
  console.log('--- 1. Testing mutualFundService.searchFunds ---');
  try {
    const searchResult = await mutualFundService.searchFunds('SBI');
    console.log('✅ Search Success:', searchResult.length, 'funds found');
    console.log('Sample fund:', searchResult[0]);
  } catch (e: any) {
    console.error('❌ Search Error:', e.message);
  }

  console.log('\n--- 2. Testing mutualFundService.listFunds ---');
  try {
    const listResult = await mutualFundService.listFunds(1, 10);
    console.log('✅ List Success:', listResult.funds.length, 'funds listed');
  } catch (e: any) {
    console.error('❌ List Error:', e.message);
  }

  const testSchemeCode = '102885'; // SBI EQUITY HYBRID FUND (Active)

  console.log(`\n--- 3. Testing mutualFundService.getFundDetails (${testSchemeCode}) ---`);
  try {
    const details = await mutualFundService.getFundDetails(testSchemeCode);
    console.log('✅ Details Success:', details.schemeName);
  } catch (e: any) {
    console.error('❌ Details Error:', e.message);
  }

  console.log(`\n--- 4. Testing mutualFundService.getLatestNav (${testSchemeCode}) ---`);
  try {
    const nav = await mutualFundService.getLatestNav(testSchemeCode);
    console.log('✅ NAV Success:', nav.nav, 'on', nav.date);
  } catch (e: any) {
    console.error('❌ NAV Error:', e.message);
  }

  console.log(`\n--- 5. Testing indicatorService.computeIndicators (${testSchemeCode}) ---`);
  try {
    const indicators = await indicatorService.computeIndicators(testSchemeCode, ['rsi', 'sma']);
    console.log('✅ Indicators Success:', Object.keys(indicators.indicators).join(', '));
  } catch (e: any) {
    console.error('❌ Indicators Error:', e.message);
  }

  console.log('\n--- 6. Testing screeningService.screenFunds ---');
  try {
    const screenResult = await screeningService.screenFunds({
      universe: 'all',
      rules: [{ field: 'latest_nav', operator: 'gt', value: 10 }],
      page: 1,
      limit: 5,
      minHistoryDays: 30
    });
    console.log('✅ Screening SuccessMatched:', screenResult.summary.matchedFunds, 'funds');
  } catch (e: any) {
    console.error('❌ Screening Error:', e.message);
  }
}

verifyServices();
