import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MapService } from './shared/services/map-service';
import { Header } from './core/layout/header/header';
import { ToastContainer } from './core/layout/toast-container/toast-container';
import { MapView } from './features/map/map-view/map-view';

// Coquille de l'application : en-tête, pages routées dans la barre latérale, carte persistante.
// MapService est fourni ici pour que la carte et toutes les pages partagent la même instance.
@Component({
  imports: [RouterOutlet, Header, MapView, ToastContainer],
  providers: [MapService],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {}
