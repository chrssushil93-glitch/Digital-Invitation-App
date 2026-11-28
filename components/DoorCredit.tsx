/** Credits required by the CC BY 4.0 license of the 3D chandelier in the invitation scenes. */
const L = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">{children}</a>
);
export default function DoorCredit() {
  return (
    <p className="credit">
      3D model: “700511 Classic Osgona chandelier” by LIGHTSTAR GROUP on Sketchfab, licensed{" "}
      <L href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</L>.
    </p>
  );
}
