import { Routes } from '@angular/router';
import { TripView } from './components/trip-view/trip-view';
import { standaloneLastTripGuard } from './services/pwa-launch';


export const routes: Routes = [
  { path: '', pathMatch: 'full', canActivate: [standaloneLastTripGuard], component: TripView },
  { path: 'trip/:tripId', component: TripView },
  { path: 'trip/:tripId/:planId', component: TripView }
];
