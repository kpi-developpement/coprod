package com.kyntus.coprod_backend.repository;

import com.kyntus.coprod_backend.entity.StockSituation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface StockSituationRepository extends JpaRepository<StockSituation, String> {
}
