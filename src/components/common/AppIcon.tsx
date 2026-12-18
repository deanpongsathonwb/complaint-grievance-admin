import { ICON_REGISTRY, type IconName } from '../../constants/icons';

interface AppIconProps {
  name: IconName;
  className?: string;
  'aria-hidden'?: boolean;
}

export function AppIcon({ name, className = 'h-4 w-4', 'aria-hidden': ariaHidden = true }: AppIconProps) {
  const IconComponent = ICON_REGISTRY[name] ?? ICON_REGISTRY.helpCircle;
  return <IconComponent className={className} aria-hidden={ariaHidden} />;
}
