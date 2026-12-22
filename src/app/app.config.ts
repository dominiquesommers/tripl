import { ApplicationConfig, provideBrowserGlobalErrorListeners, importProvidersFrom, isDevMode } from '@angular/core';
import { provideRouter, RouteReuseStrategy, withComponentInputBinding, withRouterConfig } from '@angular/router';
import {provideHttpClient, withFetch, withInterceptors} from '@angular/common/http';
import { provideNativeDateAdapter } from '@angular/material/core';
import { LucideAngularModule, ArrowUpRight, Plane, MapPin, Moon, Trash2, TrainFront, Bus, Car, Ship, Footprints, Milestone,
  MoreVertical, Settings2, ArrowLeft, GripVertical, Check, X, Eye, EyeOff, MapPinCheck, MapPinX, MapPinMinus, MapPinPlus,
  MapPinOff, ChevronUp, ChevronDown, Plus, Bed, Route, CloudSun, Wallet, TriangleAlert, Ticket, StickyNote, Globe, Home,
  Utensils, ShoppingBag, Hotel, Maximize2, Sigma, Activity, Circle, Clock, Info, Copy, Euro, Map, Crosshair, NotebookPen,
  Tag, Receipt, Link, Calendar, CreditCard, Shield, HelpCircle, Mail, MessageCircle, Star, Sparkles, Binoculars, Camera,
  Zap, Compass, Telescope, LogOut, LogIn, ArrowRight, CalendarX, Banknote, Users, UserPlus, SkipForward, Flag, FlagOff,
  Ellipsis, Signpost, Repeat, Bike, CarTaxiFront, MousePointer2, Heart, Pencil, ArrowUp, ArrowDown, LockOpen, MoveDown, MoveUp,
  ArrowDownToLine, ArrowUpToLine, Search, ExternalLink, CalendarDays, CloudOff, RefreshCw, ListTodo
} from 'lucide-angular';

import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { routes } from './app.routes';
import {authInterceptor} from './interceptors/auth.interceptor';
import { TripViewReuseStrategy } from './route-reuse.strategy';
import { provideServiceWorker } from '@angular/service-worker';


export const appConfig: ApplicationConfig = {
  providers: [
    provideNativeDateAdapter(),
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withRouterConfig({ paramsInheritanceStrategy: 'always' })
    ),
    { provide: RouteReuseStrategy, useClass: TripViewReuseStrategy },
    provideClientHydration(withEventReplay()),
    provideHttpClient(
      withFetch(),
      withInterceptors([authInterceptor])
    ),
    importProvidersFrom(
      MatSnackBarModule,
      LucideAngularModule.pick({
        Plane, MapPin, Moon, Trash2, Bus, Car, Ship, Footprints, Milestone, ChevronUp, ChevronDown, Plus, NotebookPen,
        MoreVertical, ArrowUpRight, Settings2, ArrowLeft, GripVertical, Check, X, Eye, EyeOff, MapPinCheck, MapPinX, Tag,
        MapPinMinus, MapPinPlus, MapPinOff, TrainFront, Bed, Route, CloudSun, Wallet, TriangleAlert, Ticket, StickyNote, Globe,
        Home, Utensils, ShoppingBag, Hotel, Maximize2, Sigma, Activity, Circle, Clock, Info, Copy, Euro, Map, Crosshair,
        Receipt, Link, Calendar, CreditCard, Shield, HelpCircle, Mail, MessageCircle, Star, Sparkles, Binoculars, Camera,
        Zap, Compass, Telescope, LogOut, LogIn, ArrowRight, CalendarX, Banknote, Users, UserPlus, SkipForward, Flag, FlagOff, 
        Ellipsis, Signpost, Repeat, Bike, CarTaxiFront, MousePointer2, Heart, Pencil, ArrowUp, ArrowDown, LockOpen, MoveDown, MoveUp,
        ArrowDownToLine, ArrowUpToLine, Search, ExternalLink, CalendarDays, CloudOff, RefreshCw, ListTodo
      })
    ),
    provideAnimationsAsync(), provideServiceWorker('ngsw-worker.js', {
            enabled: !isDevMode(),
            registrationStrategy: 'registerWhenStable:30000'
          })
  ]
};
