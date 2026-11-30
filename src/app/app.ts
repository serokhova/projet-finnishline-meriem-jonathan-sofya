import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MapService } from './shared/services/map-service';
import { Header } from './core/layout/header/header';
import { ToastContainer } from './core/layout/toast-container/toast-container';
import { MapView } from './features/map/map-view/map-view';

@Component({
  imports: [RouterOutlet, Header, MapView, ToastContainer],
  providers: [MapService],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {}
