import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NovaAnalise } from './nova-analise';

describe('NovaAnalise', () => {
  let component: NovaAnalise;
  let fixture: ComponentFixture<NovaAnalise>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NovaAnalise],
    }).compileComponents();

    fixture = TestBed.createComponent(NovaAnalise);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
