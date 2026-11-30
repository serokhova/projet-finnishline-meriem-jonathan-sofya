import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

interface NavItem {
  path: string;
  label: string;
}

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.html',
  styleUrl: './header.scss',
})
export class Header {
  // Chaque fonctionnalité ajoute son entrée ici en même temps que sa route
  protected readonly navItems: NavItem[] = [
    { path: '/planner', label: 'Journey' },
    { path: '/nearby', label: 'Nearby' },
    { path: '/stops', label: 'Stops' },
    { path: '/lines', label: 'Lines' },
    { path: '/alerts', label: 'Alerts' },
    { path: '/favorites', label: 'Favorites' },
  ];

  // Menu replié sur mobile (géré sans le JavaScript de Bootstrap)
  protected readonly menuOpen = signal(false);

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }
}
