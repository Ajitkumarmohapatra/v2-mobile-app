import AxisRing from '@/assets/images/trust/axis-ring.svg';
import IciciRing from '@/assets/images/trust/icici-ring.svg';
import SbiRing from '@/assets/images/trust/sbi-ring.svg';

export function IciciTrustLogo({ size = 20 }: { size?: number }) {
  return <IciciRing height={size} width={size} />;
}

export function SbiTrustLogo({ size = 20 }: { size?: number }) {
  return <SbiRing height={size} width={size} />;
}

export function AxisTrustLogo({ size = 20 }: { size?: number }) {
  return <AxisRing height={size} width={size} />;
}
