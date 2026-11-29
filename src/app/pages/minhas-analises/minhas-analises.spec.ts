import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MinhasAnalises } from './minhas-analises';

describe('MinhasAnalises', () => {
  let component: MinhasAnalises;
  let fixture: ComponentFixture<MinhasAnalises>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MinhasAnalises],
    }).compileComponents();

    fixture = TestBed.createComponent(MinhasAnalises);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
