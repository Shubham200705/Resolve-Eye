import Link from 'next/link';
import { Logo } from '@/components/brand/logo';

export function PublicFooter() {
  return (
    <footer className="border-t border-white/10 bg-navy-950 text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-8">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-400">
            Report problems at restaurants, hostels and PGs, and track them until they are actually fixed.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-bold">Platform</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-400">
            <li><Link className="hover:text-white" href="/places">Explore places</Link></li>
            <li><Link className="hover:text-white" href="/community">Community reports</Link></li>
            <li><Link className="hover:text-white" href="/report">Report a problem</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-bold">For management</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-400">
            <li><Link className="hover:text-white" href="/signup?role=management">Register your place</Link></li>
            <li><Link className="hover:text-white" href="/#resolution-score">Resolution Score</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-bold">Emergency?</h3>
          <p className="mt-3 text-sm text-slate-400">
            For fire, medical or safety emergencies call <strong className="text-white">112</strong> first. ResolveEye is not an emergency service.
          </p>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-4 py-5 text-xs text-slate-500 sm:px-6 lg:px-8">© {new Date().getFullYear()} ResolveEye. Resolution over reviews.</p>
      </div>
    </footer>
  );
}
