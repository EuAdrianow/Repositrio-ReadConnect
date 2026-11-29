
import { Routes } from '@angular/router';

import { MainLayout } from './layouts/main-layout/main-layout';

import { Home } from './pages/home/home';
import { Biblioteca } from './pages/biblioteca/biblioteca';
import { DetalhesObra } from './pages/detalhes-obra/detalhes-obra';
import { NovaAnalise } from './pages/nova-analise/nova-analise';
import { MinhasAnalises } from './pages/minhas-analises/minhas-analises';
import { Perfil } from './pages/perfil/perfil';
import { Login } from './pages/login/login';
import { Cadastro } from './pages/cadastro/cadastro';
import { NotFound } from './pages/not-found/not-found';
import {
    authGuard,
    guestGuard
} from './guards/auth-guard';
import { interacaoGuard } from './guards/interacao-guard';

export const routes: Routes = [

    {
        path: 'login',
        component: Login,
        canActivate: [guestGuard]
    },

    {
        path: 'cadastro',
        component: Cadastro,
        canActivate: [guestGuard]
    },

    {
        path: '',
        component: MainLayout,
        canActivate: [authGuard],
        canActivateChild: [authGuard],

        children: [

            {
                path: '',
                component: Home
            },

            {
                path: 'biblioteca',
                component: Biblioteca
            },

            {
                path: 'obra/:id',
                component: DetalhesObra
            },

            {
                path: 'nova-analise',
                component: NovaAnalise,
                canActivate: [interacaoGuard]
            },
            {
                path: 'editar-analise/:id',
                component: NovaAnalise,
                canActivate: [interacaoGuard]
            },
            {
                path: 'minhas-analises',
                component: MinhasAnalises,
                canActivate: [interacaoGuard]
            },
            {
                path: 'perfil',
                component: Perfil,
                canActivate: [interacaoGuard]
            },

        ]
    },

    {
        path: '404',
        component: NotFound
    },

    {
        path: '**',
        redirectTo: '404'
    }

];