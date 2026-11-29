import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DetalhesObra } from './detalhes-obra';

describe('DetalhesObra', () => {
  let component: DetalhesObra;
  let fixture: ComponentFixture<DetalhesObra>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DetalhesObra],
    }).compileComponents();

    fixture = TestBed.createComponent(DetalhesObra);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
