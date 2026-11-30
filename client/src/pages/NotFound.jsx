
import { useNavigate } from 'react-router-dom';

const sans = "font-['Inter_Tight','Helvetica_Neue',Helvetica,Arial,sans-serif]";
const tight = `${sans} font-bold tracking-[-0.045em] leading-[0.95]`;

const grain = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>"
)}")`;

const Plus = ({ className = '' }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 14 14">
    <path d="M7 0v14M0 7h14" stroke="currentColor" strokeWidth="2.2" />
  </svg>
);

export default function NotFound() {
  const nav = useNavigate();

  return (
    <main className="relative flex min-h-screen items-center overflow-hidden bg-[#e9e9e7] text-[#111]">

      <div
        className="pointer-events-none absolute inset-0 opacity-[0.18] mix-blend-multiply"
        style={{ backgroundImage: grain }}
      />
      <div className="relative z-10 mx-auto w-full max-w-[900px] px-6 sm:px-10">

        <section className="my-16">
          <p className={`${tight} m-0 text-right text-[14px]`}>
            error / 404
          </p>

          <div className="mt-6">
            <p className={`${tight} m-0 mb-1 text-[16px] italic`}>
              well,
            </p>

            <h1 className={`${tight} m-0 flex flex-wrap items-center text-[clamp(75px,19vw,180px)] leading-[0.85]`}>
              <span>lost</span>
              <span className="bg-[#111] px-[0.06em] text-[#e9e9e7]">
                page
              </span>
            </h1>

            <p className={`${tight} m-0 mt-4 text-[17px] italic`}>
              noun
            </p>

            <p className={`${tight} m-0 mt-1 max-w-[380px] text-[19px]`}>
              the page you're looking for isn't here. maybe it never was.
            </p>
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-3">
            <button
              className={`${sans} inline-flex cursor-pointer items-center gap-2 bg-[#111] px-4 py-2.5 text-[13px] font-bold tracking-[-0.03em] text-[#e9e9e7] transition duration-150 hover:bg-[#333]`}
              onClick={() => nav('/')}
            >
              back home <Plus className="size-2.5" />
            </button>

            <button
              className={`${sans} cursor-pointer border-2 border-[#111] px-4 py-2.5 text-[13px] font-bold tracking-[-0.03em] transition duration-150 hover:bg-[#111] hover:text-[#e9e9e7]`}
              onClick={() => {
                if (window.history.length > 1) nav(-1);
                else nav('/');
              }}
            >
              go back ←
            </button>
          </div>
        </section>

      </div>
    </main>
  );
}
