#!/usr/bin/env node
/**
 * One-time migration: flat components/ui/*.tsx → folder structure (mobile-app style).
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const UI_DIR = path.join(ROOT, 'components/ui');

const MIGRATION = {
  'AppButton.tsx': 'button/button.tsx',
  'IconButton.tsx': 'button/icon-button.tsx',
  'OtpInput.tsx': 'input/otp-input.tsx',
  'MobileNumberInput.tsx': 'input/mobile-number-input.tsx',
  'InputField.tsx': 'input/input-field.tsx',
  'DobInput.tsx': 'input/dob-input.tsx',
  'Checkbox.tsx': 'input/checkbox.tsx',
  'NumberKeypad.tsx': 'input/number-keypad.tsx',
  'Slider.tsx': 'input/slider.tsx',
  'ResendOtp.tsx': 'input/resend-otp.tsx',
  'RadioButton.tsx': 'input/radio-button.tsx',
  'BmNavHeader.tsx': 'page/bm-nav-header.tsx',
  'BmHeaderLogo.tsx': 'page/bm-header-logo.tsx',
  'PageHeader.tsx': 'page/page-header.tsx',
  'IntentCard.tsx': 'intent/intent-card.tsx',
  'IntentCardBackground.tsx': 'intent/intent-card-background.tsx',
  'IntentCalculatorButton.tsx': 'intent/intent-calculator-button.tsx',
  'intent-calculator-path.ts': 'intent/intent-calculator-path.ts',
  'FlowChip.tsx': 'tag/flow-chip.tsx',
  'Tag.tsx': 'tag/tag.tsx',
  'TagPopular.tsx': 'tag/tag-popular.tsx',
  'Chip.tsx': 'tag/chip.tsx',
  'TopSelection.tsx': 'selection/top-selection.tsx',
  'McqButton.tsx': 'selection/mcq-button.tsx',
  'BasketCard.tsx': 'card/basket-card.tsx',
  'BankCard.tsx': 'card/bank-card.tsx',
  'BankAccountCard.tsx': 'card/bank-account-card.tsx',
  'InviteCard.tsx': 'card/invite-card.tsx',
  'EnterAmountCard.tsx': 'card/enter-amount-card.tsx',
  'FlowCalculatorCard.tsx': 'card/flow-calculator-card.tsx',
  'DashboardCards.tsx': 'card/dashboard-cards.tsx',
  'OrderCard.tsx': 'card/order-card.tsx',
  'StreakCard.tsx': 'card/streak-card.tsx',
  'SipFrequencyCard.tsx': 'card/sip-frequency-card.tsx',
  'TrustFooter.tsx': 'trust/trust-footer.tsx',
  'TrustStrip.tsx': 'trust/trust-strip.tsx',
  'TrustBankLogos.tsx': 'trust/trust-bank-logos.tsx',
  'SocialProofRow.tsx': 'trust/social-proof-row.tsx',
  'TextLink.tsx': 'text/text-link.tsx',
  'ConsentText.tsx': 'text/consent-text.tsx',
  'Toast.tsx': 'feedback/toast.tsx',
  'Stepper.tsx': 'feedback/stepper.tsx',
  'PopupNotification.tsx': 'feedback/popup-notification.tsx',
  'BottomNavBar.tsx': 'nav/bottom-nav-bar.tsx',
  'Calendar.tsx': 'calendar/calendar.tsx',
  'CalendarDrawer.tsx': 'calendar/calendar-drawer.tsx',
  'FaqList.tsx': 'content/faq-list.tsx',
  'FaqRow.tsx': 'content/faq-row.tsx',
  'PromoBannerCarousel.tsx': 'content/promo-banner-carousel.tsx',
  'CarouselPagination.tsx': 'content/carousel-pagination.tsx',
  'GoalsPicker.tsx': 'content/goals-picker.tsx',
  'RiskMeter.tsx': 'content/risk-meter.tsx',
  'ProfileListRow.tsx': 'content/profile-list-row.tsx',
  'WelcomeVideo.tsx': 'media/welcome-video.tsx',
  'SplashScreen.tsx': 'media/splash-screen.tsx',
  'DrawerSheet.tsx': 'sheet/drawer-sheet.tsx',
};

function stripExt(file) {
  return file.replace(/\.(tsx?)$/, '');
}

const importMap = new Map();
for (const [oldFile, newFile] of Object.entries(MIGRATION)) {
  const oldBase = stripExt(oldFile);
  const newBase = stripExt(newFile);
  importMap.set(oldBase, `components/ui/${newBase}`);
}

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      walk(full, acc);
    } else if (/\.(tsx?|jsx?|mjs)$/.test(entry.name)) {
      acc.push(full);
    }
  }
  return acc;
}

function rewriteImports(content) {
  let next = content;
  for (const [oldBase, newPath] of importMap) {
    const patterns = [
      new RegExp(`@/components/ui/${oldBase}(?=['"])`, 'g'),
      new RegExp(`from '\\./${oldBase}'`, 'g'),
      new RegExp(`from "\\./${oldBase}"`, 'g'),
    ];
    const replacement = `@/${newPath}`;
    for (const pattern of patterns) {
      next = next.replace(pattern, (match) => {
        if (match.startsWith('from')) return `from '${replacement}'`;
        return replacement;
      });
    }
  }
  return next;
}

// Move files
for (const [oldFile, newRel] of Object.entries(MIGRATION)) {
  const from = path.join(UI_DIR, oldFile);
  const to = path.join(UI_DIR, newRel);
  if (!fs.existsSync(from)) {
    console.warn(`skip missing ${oldFile}`);
    continue;
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.renameSync(from, to);
  console.log(`moved ${oldFile} -> ${newRel}`);
}

// Rewrite imports project-wide
const files = walk(ROOT).filter(
  (f) =>
    !f.includes('node_modules') &&
    !f.includes('scripts/migrate-ui-structure.mjs'),
);
for (const file of files) {
  const original = fs.readFileSync(file, 'utf8');
  const updated = rewriteImports(original);
  if (updated !== original) {
    fs.writeFileSync(file, updated);
    console.log(`updated imports in ${path.relative(ROOT, file)}`);
  }
}

console.log('done');
