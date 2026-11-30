import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PositionPicker } from '../../shared/components/position-picker/position-picker';

@Component({
  selector: 'app-home',
  imports: [RouterLink, PositionPicker],
  templateUrl: './home.html',
})
export class Home {}
