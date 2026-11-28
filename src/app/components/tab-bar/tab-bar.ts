import { computed, inject, Component, input, output, TemplateRef } from '@angular/core';
import { CommonModule, NgTemplateOutlet, TitleCasePipe } from '@angular/common';
import {LucideAngularModule} from 'lucide-angular';
import { UiService } from '../../services/ui';


export interface TabConfig {
  id: string;
  label: string;
  icon: string;
  getValue?: () => number | string;
  template?: TemplateRef<unknown>;
}

@Component({
  selector: 'app-tab-bar',
  standalone: true,
  imports: [CommonModule, LucideAngularModule, NgTemplateOutlet],
  templateUrl: './tab-bar.html',
  styleUrl: './tab-bar.css'
})
export class TabBar {
  uiService = inject(UiService);

  isPeek = computed(() => this.uiService.isMobile() && this.uiService.sheetState() === 'peek');

  /** * The list of tab names to display.
   * Example: ['itinerary', 'seasonality', 'cost']
   */
  // tabs = input.required<string[]>();
  tabs = input.required<TabConfig[]>();

  /** * The currently active tab, controlled by the parent.
   */
  activeTab = input.required<string>();

  /** * Emits the name of the tab that was clicked.
   */
  tabSelected = output<string>();

  activeIndex = computed(() => this.tabs().findIndex(t => t.id === this.activeTab()));


  /**
   * Handles the click event and notifies the parent shell.
   * @param tab The string identifier of the clicked tab.
   */
  handleTabClick(tab: string): void {
    if (tab !== this.activeTab()) {
      this.tabSelected.emit(tab);
    }
    // Tapping any tab (including the active one) expands a collapsed sheet, like Find My
    if (this.uiService.isMobile() && this.uiService.sheetState() === 'peek') {
      this.uiService.sheetState.set('half');
    }
  }

  handleTabClick_(tab: string): void {
    if (tab !== this.activeTab()) {
      this.tabSelected.emit(tab);
      if (this.uiService.isMobile() && this.uiService.sheetState() === 'peek') {
        this.uiService.sheetState.set('half');
      }
    }
  }
}
