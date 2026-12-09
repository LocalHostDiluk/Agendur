interface PersonalAvatarProps { nombre?: string | null; apellido?: string | null; className: string }
export function PersonalAvatar({ nombre, apellido, className }: PersonalAvatarProps) {
  const initial = (nombre || "")[0] || "?";
  const second = (apellido || "")[0] || "";
  return <div className={className}>{initial}{second}</div>;
}
