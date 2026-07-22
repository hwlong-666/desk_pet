/** Owns lightweight non-character overlays such as icons, particles, and sleep symbols. */
export class VisualEffects {
  /** Creates an overlay controller for the supplied page elements. */
  public constructor(
    private readonly effects: HTMLElement,
    private readonly statusIcon: HTMLElement
  ) {}

  /** Creates a temporary icon above the character's head. */
  public showStatus(icon: string): void {
    this.statusIcon.textContent = icon;
    this.statusIcon.classList.remove('pop');
    void this.statusIcon.offsetWidth;
    this.statusIcon.classList.add('pop');
  }

  /** Creates decorative particles without introducing new character artwork. */
  public spawnParticles(symbols: readonly string[], count: number): void {
    for (let index = 0; index < count; index += 1) {
      const particle = document.createElement('span');
      particle.className = 'particle';
      particle.textContent = pick(symbols);
      particle.style.setProperty('--x', `${random(-100, 100)}px`);
      particle.style.setProperty('--y', `${random(-120, -35)}px`);
      particle.style.setProperty('--r', `${random(-45, 45)}deg`);
      particle.style.setProperty('--delay', `${index * 45}ms`);
      this.effects.appendChild(particle);
      window.setTimeout(() => particle.remove(), 1600);
    }
  }

  /** Emits floating Z symbols until the returned stop callback is invoked. */
  public startSleep(): () => void {
    const emit = (): void => {
      const symbol = document.createElement('span');
      symbol.className = 'zzz';
      symbol.textContent = pick(['z', 'Z', 'Zz']);
      this.effects.appendChild(symbol);
      window.setTimeout(() => symbol.remove(), 2300);
    };
    emit();
    const timer = window.setInterval(emit, 1300);
    return () => window.clearInterval(timer);
  }
}

/** Selects a random item from a non-empty list. */
function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

/** Produces an integer inside an inclusive range. */
function random(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
