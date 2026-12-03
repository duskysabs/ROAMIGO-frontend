import Image from "next/image";

export function AccountingIcon({ index, size = 17 }: { index: number; size?: number }) {
  return <Image src={`/images/accounting/imgSvg${index === 0 ? "" : index}.svg`} alt="" width={size} height={size} />;
}
