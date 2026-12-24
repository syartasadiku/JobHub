import React, { useState, useEffect } from 'react';

const ShowEXPshqiptar = () => {
  const [explorers, setExplorers] = useState([]);
  const [expeditions, setExpeditions] = useState([]);
  const [filteredExpeditions, setFilteredExpeditions] = useState([]);
  const [selectedNationality, setSelectedNationality] = useState(''); // State to store selected nationality

  useEffect(() => {
    const fetchExplorers = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/explorers');
        const data = await response.json();
        console.log('Fetched explorers:', data);  // Debug statement
        setExplorers(data);
      } catch (error) {
        console.error('Error fetching explorers:', error);
      }
    };

    const fetchExpeditions = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/expeditions');
        const data = await response.json();
        console.log('Fetched expeditions:', data);  // Debug statement
        setExpeditions(data);
      } catch (error) {
        console.error('Error fetching expeditions:', error);
      }
    };

    fetchExplorers();
    fetchExpeditions();
  }, []);

  useEffect(() => {
    if (explorers.length && expeditions.length && selectedNationality) {
      const filtered = expeditions.filter(expedition => {
        const explorer = explorers.find(explorer => explorer.id === expedition.ExplorerId);
        return explorer && explorer.Nationality === selectedNationality;
      });
      console.log('Filtered expeditions:', filtered);  // Debug statement
      setFilteredExpeditions(filtered);
    } else {
      setFilteredExpeditions([]); // Reset filtered expeditions if no nationality selected or data not loaded
    }
  }, [explorers, expeditions, selectedNationality]);

  const handleDropdownChange = (e) => {
    setSelectedNationality(e.target.value);
  };

  return (
    <div>
      <h1>Expeditions Filtered by Nationality</h1>
      <div>
        <label>Select Nationality:</label>
        <select value={selectedNationality} onChange={handleDropdownChange}>
          <option value="">Select a Nationality</option>
          {/* Assume nationalities are fetched dynamically from explorers */}
          {explorers.map((explorer) => (
            <option key={explorer.id} value={explorer.Nationality}>
              {explorer.Nationality}
            </option>
          ))}
        </select>
      </div>
      <ul>
        {filteredExpeditions.map((expedition) => (
          <li key={expedition.id}>
            {expedition.Destination} - Crew Size: {expedition.CrewSize} (Explorer ID: {expedition.ExplorerId})
          </li>
        ))}
      </ul>
    </div>
  );
};

export default ShowEXPshqiptar;
